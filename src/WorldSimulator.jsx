import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { onSnapshot, query } from 'firebase/firestore';
import { 
    Map, Send, RefreshCw, Sword, MessageSquare, User, Globe, Briefcase, 
    ShoppingCart, Heart, Settings, X, HandCoins, Backpack, Coins, 
    ArrowRightLeft, Info, Shield, Skull 
} from 'lucide-react';

import { auth, getPlayerDocRef, getPublicCollectionRef, getChatQuery, sendChatMessage, getChatRoomId } from './firebase';
import { 
    AethelgardEngine, 
    DEFAULT_PLAYER_STATE, 
    JOBS, LOCATIONS, ITEMS, MARKET_ITEMS, NPC_MESSAGES,
    getLocationData, getRandom 
} from './AethelgardEngine';

// 분리된 컴포넌트 Import
import CharacterCreation from './components/CharacterCreation';
import EncounterProfile from './components/EncounterProfile';
import InventoryView from './components/InventoryView';
import SettingsModal from './components/SettingsModal';

export default function WorldSimulator() {
  // ====================================================================
  // 1. State Management
  // ====================================================================
  const [user, setUser] = useState(null);
  const [player, setPlayer] = useState(null);
  const [viewMode, setViewMode] = useState('auth'); // auth, char_create, main, inventory, trade, travel, job, user_trade
  
  const [worldTime, setWorldTime] = useState({ day: 1, time: '아침' });
  const [logs, setLogs] = useState([]);
  const [onlinePlayers, setOnlinePlayers] = useState([]);
  
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [showSettings, setShowSettings] = useState(false);

  const [currentEncounter, setCurrentEncounter] = useState(null); 
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([]); 
  
  const chatEndRef = useRef(null);
  const logContainerRef = useRef(null);
  
  // NPC Auto-chat & Trade states
  const lastActivityRef = useRef(Date.now());
  const interactionTimerRef = useRef(null);
  const [npcTradeMode, setNpcTradeMode] = useState(false);
  const [npcInfoMode, setNpcInfoMode] = useState(false);

  // ====================================================================
  // 2. Helper Functions
  // ====================================================================
  const addLog = (text, type = 'normal') => {
    setLogs(prev => [...prev, { id: Date.now() + Math.random(), text, type }]);
  };

  const handleSaveApiKey = (key) => {
      setApiKey(key);
      localStorage.setItem('gemini_api_key', key);
      addLog("API 키가 저장되었습니다.", "success");
      setShowSettings(false);
  };

  const updateActivity = () => {
      lastActivityRef.current = Date.now();
  };

  // ====================================================================
  // 3. Effects (Auth, Timer, Sync)
  // ====================================================================
  
  // Auth & Player Data Sync
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
        setUser(u);
        if (u) {
            // 플레이어 데이터 구독
            const unsubPlayer = onSnapshot(getPlayerDocRef(u.uid), (doc) => {
                if (doc.exists()) {
                    const data = doc.data();
                    const mergedPlayer = { 
                        ...DEFAULT_PLAYER_STATE, 
                        ...data, 
                        equipment: { ...DEFAULT_PLAYER_STATE.equipment, ...data.equipment },
                        userId: u.uid 
                    };
                    setPlayer(mergedPlayer);
                    if (viewMode === 'auth' || viewMode === 'char_create') setViewMode('main');
                } else {
                    // 문서가 없으면 캐릭터 생성 화면으로
                    setViewMode('char_create');
                }
            });

            // 온라인 플레이어 구독
            const onlineQuery = query(getPublicCollectionRef('onlinePlayers'));
            const unsubOnline = onSnapshot(onlineQuery, (snap) => {
                const players = snap.docs
                    .map(d => d.data())
                    .filter(p => p.userId !== u.uid && Date.now() - p.lastSeen < 60000); 
                setOnlinePlayers(players);
            });

            return () => { unsubPlayer(); unsubOnline(); };
        } else {
            setPlayer(null);
            setViewMode('auth');
        }
    });
    return () => unsubAuth();
  }, [auth]);

  // NPC Interaction Timer
  useEffect(() => {
      if (currentEncounter && currentEncounter.type === 'npc') {
          lastActivityRef.current = Date.now();
          
          const checkInactivity = () => {
              const now = Date.now();
              const elapsed = now - lastActivityRef.current;

              if (elapsed > 30000) { // 30초 경과
                  const leaveMsg = getRandom(NPC_MESSAGES.leave);
                  addLog(`${currentEncounter.name}: "${leaveMsg}"`, 'response');
                  setCurrentEncounter(null);
                  setNpcTradeMode(false);
                  setNpcInfoMode(false);
              } else if (elapsed > 10000 && elapsed < 11000) { // 10초 경과
                  const boredMsg = getRandom(NPC_MESSAGES.bored);
                  addLog(`${currentEncounter.name}: "${boredMsg}"`, 'response');
              }
          };

          interactionTimerRef.current = setInterval(checkInactivity, 1000);
          return () => clearInterval(interactionTimerRef.current);
      }
  }, [currentEncounter?.id]); 

  // Chat Message Sync (Only when meeting user)
  useEffect(() => {
    if (currentEncounter?.type === 'user' && player) {
        const roomId = getChatRoomId(player.userId, currentEncounter.userId);
        const q = getChatQuery(roomId);
        const unsubChat = onSnapshot(q, (snap) => {
            const msgs = snap.docs.map(d => d.data());
            setChatMessages(msgs);
            setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
        });
        return () => unsubChat();
    } else {
        setChatMessages([]);
    }
  }, [currentEncounter, player]);

  // Auto Save & Online Status Update
  useEffect(() => {
    if (player && viewMode !== 'auth' && viewMode !== 'char_create') {
        const timer = setInterval(() => {
            AethelgardEngine.savePlayerState(player);
            AethelgardEngine.updateOnlineStatus(player);
        }, 3000);
        return () => clearInterval(timer);
    }
  }, [player, viewMode]);

  // ====================================================================
  // 4. Action Handlers
  // ====================================================================

  const handleCreatePlayer = (name, race, gender) => {
      if (!user) return;
      const newPlayer = AethelgardEngine.createNewPlayer(user.uid, name, race, gender);
      setPlayer(newPlayer);
      AethelgardEngine.savePlayerState(newPlayer);
      setViewMode('main');
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    updateActivity();

    const text = chatInput;
    setChatInput('');

    if (currentEncounter?.type === 'user') {
        const roomId = getChatRoomId(player.userId, currentEncounter.userId);
        await sendChatMessage(roomId, player.userId, player.name, text);
    } else if (currentEncounter?.type === 'npc' || currentEncounter?.type === 'monster') {
        addLog(`나: "${text}"`);
        
        if (currentEncounter.type === 'npc') {
             await AethelgardEngine.updateNPCMemory(currentEncounter.id, player.userId, player.name, 'chat', text);
        }

        const response = await AethelgardEngine.generateAIResponse(currentEncounter, text, player, apiKey);
        addLog(`${currentEncounter.name}: "${response}"`, 'response');
        updateActivity();
    }
  };

  const handleAction = async (actionType) => {
      if (!currentEncounter) return;
      updateActivity();

      if (currentEncounter.type === 'user') {
          if (actionType === 'attack') {
              addLog(`${currentEncounter.name}님을 공격합니다!`, 'danger');
              const result = await AethelgardEngine.processPvpAttack(player, currentEncounter);
              addLog(result.log, result.success ? 'success' : 'warning');
          } else if (actionType === 'trade') {
              setViewMode('user_trade');
          }
      } else {
          const { newPlayer, newTarget, log, type, encounterEnd } = AethelgardEngine.handleGameAction(actionType, currentEncounter, player);
          setPlayer(newPlayer);
          addLog(log, type);
          if (encounterEnd) {
              setCurrentEncounter(null);
              setNpcTradeMode(false);
              setNpcInfoMode(false);
          } else {
              setCurrentEncounter(newTarget);
          }
      }
  };

  const handleExplore = async () => {
      const localUsers = onlinePlayers.filter(p => p.location === player.location);
      
      // 1. 유저 조우 (30%)
      if (localUsers.length > 0 && Math.random() > 0.7) {
          const target = localUsers[Math.floor(Math.random() * localUsers.length)];
          setCurrentEncounter({ ...target, type: 'user' }); 
          addLog(`[만남] 다른 플레이어 '${target.name}'님을 만났습니다!`, 'info');
          return;
      }

      // 2. 몬스터/NPC 조우
      if (Math.random() > 0.5) {
          const locData = getLocationData(player.location);
          let isMonster = Math.random() > 0.7; // 30% 확률로 몬스터
          
          if (locData.isSafe) {
              isMonster = false;
          }
          
          if (isMonster) {
             const monster = AethelgardEngine.createMonster(player.level);
             setCurrentEncounter(monster);
             addLog(`야생의 ${monster.name}이(가) 나타났습니다!`, 'danger');
          } else {
             addLog("주변을 탐색합니다...", "normal");
             const npc = await AethelgardEngine.getOrCreateNPC(player.location, player.level);
             setCurrentEncounter(npc);
             setNpcTradeMode(false);
             setNpcInfoMode(false);
             addLog(`${npc.name}을(를) 만났습니다.`, 'normal');
          }
      } else {
          // 3. 아무것도 없음
          addLog("주변이 조용합니다. 평화로운 바람이 붑니다.");
          const { newPlayer, newWorldTime } = AethelgardEngine.passTime(player, worldTime);
          setPlayer(newPlayer);
          setWorldTime(newWorldTime);
      }
  };

  const handleTrade = (itemName, action) => {
      const item = MARKET_ITEMS[itemName] || ITEMS[itemName];
      const price = item?.price || 0;
      
      let newP = { ...player };
      
      if (action === 'buy') {
          if (newP.gold >= price) {
              newP.gold -= price;
              newP.inventory.push(itemName);
              addLog(`${itemName} 구매 완료 (-${price}G)`, 'success');
          } else {
              addLog("골드가 부족합니다.", 'warning');
          }
      } else if (action === 'sell') {
          const idx = newP.inventory.indexOf(itemName);
          if (idx > -1) {
              newP.inventory.splice(idx, 1);
              const sellPrice = Math.floor(price * 0.8);
              newP.gold += sellPrice;
              addLog(`${itemName} 판매 완료 (+${sellPrice}G)`, 'success');
          }
      } else if (action === 'npc_buy' && currentEncounter) {
          const npcPrice = Math.floor(price * 1.2);
          if (newP.gold >= npcPrice) {
              const npcInvIdx = currentEncounter.inventory.indexOf(itemName);
              if (npcInvIdx > -1) {
                  newP.gold -= npcPrice;
                  newP.inventory.push(itemName);
                  
                  const newEncounter = { ...currentEncounter };
                  newEncounter.inventory.splice(npcInvIdx, 1);
                  setCurrentEncounter(newEncounter);
                  
                  addLog(`${currentEncounter.name}에게서 ${itemName} 구매 완료 (-${npcPrice}G)`, 'success');
                  AethelgardEngine.updateNPCMemory(currentEncounter.id, player.userId, player.name, 'trade');
                  updateActivity();
              }
          } else {
              addLog("골드가 부족합니다.", 'warning');
          }
      } else if (action === 'user_give' && currentEncounter) {
           const idx = newP.inventory.indexOf(itemName);
           if (idx > -1) {
               newP.inventory.splice(idx, 1);
               addLog(`${currentEncounter.name}님에게 ${itemName}을(를) 건넸습니다.`, 'success');
               const roomId = getChatRoomId(player.userId, currentEncounter.userId);
               sendChatMessage(roomId, 'system', 'System', `🎁 ${player.name}님이 [${itemName}]을(를) 선물했습니다!`, 'normal');
           }
      }
      setPlayer(newP);
  };

  const handleBuyInfo = async (targetUserId) => {
      if (!currentEncounter || currentEncounter.type !== 'npc') return;

      const result = await AethelgardEngine.buyNPCInfo(player, currentEncounter, targetUserId);
      
      if (result.success) {
          setPlayer(result.newPlayer);
          addLog(`${currentEncounter.name}: "${result.msg}"`, 'response');
      } else {
          addLog(`${currentEncounter.name}: "${result.msg}"`, 'warning');
      }
      updateActivity();
  };

  const handleUseInventoryItem = (index) => {
      const { newPlayer, log, type } = AethelgardEngine.useItem(player, index);
      setPlayer(newPlayer);
      addLog(log, type);
  };

  const handleUnequip = (slot) => {
      const { success, newPlayer, log } = AethelgardEngine.unequipItem(player, slot);
      setPlayer(newPlayer);
      addLog(log, success ? 'success' : 'danger');
  };

  // ====================================================================
  // 5. Sub-Views (Inline for Simplicity where components not extracted)
  // ====================================================================

  const UserTradeView = () => (
    <div className="h-full flex flex-col p-4 bg-gray-900">
        <div className="flex justify-between mb-4">
            <h2 className="text-xl font-bold text-yellow-400 flex items-center gap-2"><ArrowRightLeft/> {currentEncounter?.name}님과 거래</h2>
            <button onClick={() => setViewMode('main')} className="text-gray-400 hover:text-white">닫기</button>
        </div>
        <div className="bg-gray-800 p-4 rounded overflow-y-auto border border-gray-700 flex-1">
            <h3 className="font-bold mb-4 text-gray-400">내 가방 (선물할 아이템 선택)</h3>
            <div className="space-y-2">
                {player.inventory.length === 0 && <div className="text-gray-500 text-center">가방이 비었습니다.</div>}
                {player.inventory.map((item, i) => (
                    <div key={i} className="flex justify-between items-center bg-gray-700 p-3 rounded hover:bg-gray-600">
                        <span>{item}</span>
                        <button onClick={() => { handleTrade(item, 'user_give'); setViewMode('main'); }} className="text-xs bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-500">선물하기</button>
                    </div>
                ))}
            </div>
        </div>
    </div>
  );

  // ====================================================================
  // 6. Main Render
  // ====================================================================

  if (!user) return (
      <div className="flex flex-col items-center justify-center h-full p-8 space-y-4 bg-gray-950 text-white">
          <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500 mb-4">Aethelgard</h1>
          <p className="text-gray-400 mb-8">끝없는 모험이 기다리는 텍스트 RPG</p>
          <button onClick={() => signInAnonymously(auth)} className="bg-gray-800 hover:bg-gray-700 border border-gray-700 px-6 py-4 rounded text-white font-bold transition-all">게스트로 시작하기</button>
      </div>
  );
  
  // 캐릭터 생성 컴포넌트 사용
  if (viewMode === 'char_create') return <CharacterCreation onComplete={handleCreatePlayer} />;
  
  if (!player) return <div className="flex justify-center items-center h-full bg-gray-950 text-white">로딩 중...</div>;

  return (
    <div className="flex h-screen bg-gray-950 text-white overflow-hidden font-sans">
      {/* 설정 모달 컴포넌트 사용 */}
      {showSettings && (
        <SettingsModal 
            apiKey={apiKey} 
            setApiKey={setApiKey} 
            onSave={handleSaveApiKey} 
            onClose={() => setShowSettings(false)} 
        />
      )}

      {/* Sidebar */}
      <div className="w-72 bg-gray-900 border-r border-gray-800 flex flex-col p-4 overflow-y-auto scrollbar-thin hidden md:flex">
          <div className="mb-6">
              <div className="text-2xl font-bold text-blue-400 mb-1">{player.name}</div>
              <div className="text-xs text-gray-500 mb-3">{player.race} {player.job} (Lv.{player.level})</div>
              <div className="bg-gray-800 p-3 rounded border border-gray-700 space-y-2 text-sm">
                  <div className="flex justify-between"><span>HP</span> <span className={player.hp < player.maxHp * 0.3 ? 'text-red-500 animate-pulse' : 'text-green-400'}>{player.hp}/{player.maxHp}</span></div>
                  <div className="flex justify-between"><span>Gold</span> <span className="text-yellow-400">{player.gold} G</span></div>
              </div>
          </div>
          
          <button 
              onClick={() => setViewMode('inventory')} 
              className="mb-4 w-full bg-blue-900/30 hover:bg-blue-900/50 text-blue-300 border border-blue-800 py-3 rounded flex items-center justify-center gap-2 transition-all"
          >
              <Backpack size={18}/> 인벤토리 & 장비
          </button>

          <div className="flex-1 overflow-hidden flex flex-col">
              <h3 className="text-xs font-bold text-gray-500 mb-2 flex items-center gap-2"><Globe size={12}/> 현재 위치 접속자</h3>
              <div className="flex-1 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
                  {onlinePlayers.map(p => (
                      <div key={p.userId} onClick={() => {
                          if (p.location === player.location) {
                              setCurrentEncounter({ ...p, type: 'user' });
                              addLog(`${p.name}님에게 다가갑니다.`);
                          }
                      }} className={`text-sm p-2 rounded cursor-pointer flex items-center gap-2 ${p.location === player.location ? 'bg-green-900/20 text-green-300 border border-green-800' : 'text-gray-600 hover:bg-gray-800'}`}>
                          <User size={14}/> 
                          <div className="flex-1 overflow-hidden">
                              <div className="truncate">{p.name}</div>
                              <div className="text-[10px] opacity-50 truncate">{p.location}</div>
                          </div>
                      </div>
                  ))}
              </div>
          </div>

          <button 
              onClick={() => setShowSettings(true)} 
              className="mt-4 w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 py-2 rounded border border-gray-700 text-gray-400 text-xs transition-colors"
          >
              <Settings size={14}/> 설정 (API Key)
          </button>
      </div>

      {/* Main View */}
      <div className="flex-1 flex flex-col relative bg-gray-950">
          {/* Header */}
          <div className="h-14 border-b border-gray-800 flex items-center justify-between px-4 bg-gray-900/80 backdrop-blur z-10 shadow-md">
              <div className="flex items-center gap-2 text-blue-300 font-bold truncate"><Map size={18}/> {player.location}</div>
              <div className="flex items-center gap-3">
                   <span className="text-xs text-gray-400 hidden sm:inline">{worldTime.day}일차 {worldTime.time}</span>
                   <button onClick={() => {
                       const { newPlayer, newWorldTime } = AethelgardEngine.passTime(player, worldTime);
                       setPlayer(newPlayer);
                       setWorldTime(newWorldTime);
                       addLog("시간이 흘렀습니다.", 'info');
                   }} className="bg-gray-800 p-2 rounded hover:bg-gray-700 text-gray-400" title="시간 보내기"><RefreshCw size={14}/></button>
                   <button onClick={() => setViewMode('inventory')} className="md:hidden bg-blue-900/30 text-blue-300 p-2 rounded border border-blue-800"><Backpack size={16}/></button>
              </div>
          </div>

          <div className="flex-1 overflow-hidden relative">
              {viewMode === 'main' && (
                  <div className="absolute inset-0 flex flex-col">
                      <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin pb-20" ref={logContainerRef}>
                          {/* 조우 대상 프로필 컴포넌트 사용 */}
                          {currentEncounter && <EncounterProfile target={currentEncounter} currentUserId={player.userId} />}

                          {/* NPC Trade Overlay */}
                          {currentEncounter?.type === 'npc' && npcTradeMode && (
                              <div className="bg-gray-800 border border-gray-700 p-4 rounded-lg mb-4 animate-fade-in">
                                  <div className="flex justify-between items-center mb-2">
                                      <h4 className="font-bold text-yellow-400 flex items-center gap-2"><Coins size={16}/> {currentEncounter.name}의 소지품</h4>
                                      <button onClick={() => setNpcTradeMode(false)} className="text-xs text-gray-500 hover:text-white"><X size={14}/></button>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                      {currentEncounter.inventory && currentEncounter.inventory.length > 0 ? (
                                          currentEncounter.inventory.map((item, i) => {
                                              const price = Math.floor((ITEMS[item]?.price || 10) * 1.2);
                                              return (
                                                  <button key={i} onClick={() => handleTrade(item, 'npc_buy')} className="bg-gray-700 p-2 rounded text-xs text-left hover:bg-gray-600">
                                                      <div className="text-white">{item}</div>
                                                      <div className="text-yellow-500">{price}G</div>
                                                  </button>
                                              );
                                          })
                                      ) : (
                                          <div className="text-gray-500 text-xs col-span-3">팔 물건이 없습니다.</div>
                                      )}
                                  </div>
                              </div>
                          )}

                          {/* NPC Info Selling Overlay */}
                          {currentEncounter?.type === 'npc' && npcInfoMode && (
                              <div className="bg-gray-800 border border-gray-700 p-4 rounded-lg mb-4 animate-fade-in">
                                  <div className="flex justify-between items-center mb-2">
                                      <h4 className="font-bold text-purple-400 flex items-center gap-2"><Info size={16}/> 정보 구매 (100G)</h4>
                                      <button onClick={() => setNpcInfoMode(false)} className="text-xs text-gray-500 hover:text-white"><X size={14}/></button>
                                  </div>
                                  <div className="space-y-2">
                                      <p className="text-xs text-gray-400 mb-2">"누구에 대해 알고 싶으신가요? 제가 아는 사람들이 좀 있죠..."</p>
                                      {currentEncounter.relationships && Object.keys(currentEncounter.relationships).length > 0 ? (
                                          Object.entries(currentEncounter.relationships).map(([uid, data]) => {
                                              if (uid === player.userId) return null;
                                              return (
                                                  <button key={uid} onClick={() => handleBuyInfo(uid)} className="w-full bg-gray-700 p-2 rounded text-left hover:bg-gray-600 flex justify-between">
                                                      <span className="text-white font-bold">{data.name}</span>
                                                      <span className="text-xs text-gray-400">구매하기</span>
                                                  </button>
                                              );
                                          })
                                      ) : (
                                          <div className="text-gray-500 text-xs">아직 아는 사람이 없네요.</div>
                                      )}
                                  </div>
                              </div>
                          )}
                          
                          {currentEncounter?.type === 'user' ? (
                              <div className="flex flex-col h-full">
                                  <div className="bg-blue-900/20 p-3 rounded mb-4 border border-blue-800 flex justify-between items-center shrink-0">
                                      <span className="flex items-center gap-2 text-blue-300"><MessageSquare size={16}/> <b>{currentEncounter.name}</b>님과의 대화</span>
                                      <span className="text-[10px] bg-blue-900 text-blue-200 px-2 py-0.5 rounded-full animate-pulse">LIVE</span>
                                  </div>
                                  <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                                      {chatMessages.map((msg, idx) => (
                                          <div key={idx} className={`flex flex-col ${msg.type === 'attack' ? 'items-center' : (msg.senderId === player.userId ? 'items-end' : 'items-start')}`}>
                                              {msg.type === 'attack' ? (
                                                  <span className="text-red-300 text-xs font-bold bg-red-950/80 px-3 py-1 rounded-full border border-red-800 flex items-center gap-1"><Sword size={12}/> {msg.text}</span>
                                              ) : (
                                                  <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${msg.senderId === player.userId ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-800 text-gray-200 rounded-bl-none'}`}>
                                                      {msg.text}
                                                  </div>
                                              )}
                                          </div>
                                      ))}
                                      <div ref={chatEndRef}></div>
                                  </div>
                              </div>
                          ) : (
                              <>
                                  {logs.map((log) => (
                                      <div key={log.id} className={`p-3 rounded-lg text-sm border animate-fade-in ${
                                          log.type === 'danger' ? 'bg-red-950/30 border-red-900/50 text-red-200' : 
                                          log.type === 'success' ? 'bg-green-950/30 border-green-900/50 text-green-200' : 
                                          log.type === 'response' ? 'bg-purple-950/30 border-purple-900/50 text-purple-200' : 
                                          log.type === 'info' ? 'bg-blue-950/30 border-blue-900/50 text-blue-200' :
                                          log.type === 'warning' ? 'bg-yellow-950/30 border-yellow-900/50 text-yellow-200' :
                                          'bg-gray-800/40 border-gray-800 text-gray-300'
                                      }`}>
                                          {log.text}
                                      </div>
                                  ))}
                                  <div ref={(el) => el?.scrollIntoView({ behavior: "smooth" })}></div>
                              </>
                          )}
                      </div>
                  </div>
              )}

              {/* 인벤토리 뷰 컴포넌트 사용 */}
              {viewMode === 'inventory' && (
                  <InventoryView 
                      player={player} 
                      onClose={() => setViewMode('main')} 
                      onUnequip={handleUnequip} 
                      onUseItem={handleUseInventoryItem} 
                  />
              )}
              
              {viewMode === 'user_trade' && <UserTradeView />}
              
              {viewMode === 'trade' && (
                  <div className="h-full flex flex-col p-4 bg-gray-900">
                      <div className="flex justify-between mb-4">
                          <h2 className="text-xl font-bold text-yellow-400 flex items-center gap-2"><ShoppingCart/> 거래소</h2>
                          <button onClick={() => setViewMode('main')} className="text-gray-400 hover:text-white">닫기</button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 flex-1 overflow-hidden">
                          <div className="bg-gray-800 p-4 rounded overflow-y-auto border border-gray-700">
                              <h3 className="font-bold mb-2 text-gray-400">내 가방</h3>
                              {player.inventory.map((item, i) => (
                                  <div key={i} className="flex justify-between items-center bg-gray-700 p-2 mb-1 rounded hover:bg-gray-600">
                                      <span>{item}</span>
                                      <button onClick={() => handleTrade(item, 'sell')} className="text-xs bg-red-600 px-2 py-1 rounded hover:bg-red-500">판매</button>
                                  </div>
                              ))}
                          </div>
                          <div className="bg-gray-800 p-4 rounded overflow-y-auto border border-gray-700">
                              <h3 className="font-bold mb-2 text-gray-400">상점 물품</h3>
                              {Object.keys(MARKET_ITEMS).map(item => (
                                  <div key={item} className="flex justify-between items-center bg-gray-700 p-2 mb-1 rounded hover:bg-gray-600">
                                      <span>{item} ({MARKET_ITEMS[item].price}G)</span>
                                      <button onClick={() => handleTrade(item, 'buy')} className="text-xs bg-green-600 px-2 py-1 rounded hover:bg-green-500">구매</button>
                                  </div>
                              ))}
                          </div>
                      </div>
                  </div>
              )}
              
              {viewMode === 'travel' && (
                  <div className="h-full flex flex-col p-4 bg-gray-900">
                      <div className="flex justify-between mb-4">
                          <h2 className="text-xl font-bold text-purple-400 flex items-center gap-2"><Globe/> 월드맵 이동</h2>
                          <button onClick={() => setViewMode('main')} className="text-gray-400 hover:text-white">닫기</button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 overflow-y-auto">
                          {LOCATIONS.map(loc => (
                              <div key={loc.name} className="bg-gray-800 p-4 rounded border border-gray-700 hover:bg-gray-750">
                                  <div className="font-bold text-lg text-white">{loc.symbol} {loc.name}</div>
                                  <div className="text-xs text-gray-500 mb-2">{loc.terrain}</div>
                                  <div className="flex gap-2">
                                      <button onClick={() => { const {newPlayer, log, type} = AethelgardEngine.handleTravel(player, worldTime, loc.name, 'walk'); setPlayer(newPlayer); addLog(log, type); setViewMode('main'); }} className="flex-1 bg-gray-700 hover:bg-gray-600 py-2 rounded text-sm text-white">도보</button>
                                      <button onClick={() => { const {newPlayer, log, type} = AethelgardEngine.handleTravel(player, worldTime, loc.name, 'carriage'); setPlayer(newPlayer); addLog(log, type); setViewMode('main'); }} className="flex-1 bg-yellow-900/50 hover:bg-yellow-900/70 text-yellow-200 py-2 rounded text-sm">마차 (50G)</button>
                                  </div>
                              </div>
                          ))}
                      </div>
                  </div>
              )}

              {viewMode === 'job' && (
                  <div className="h-full flex flex-col p-4 bg-gray-900">
                      <div className="flex justify-between mb-4">
                          <h2 className="text-xl font-bold text-blue-400 flex items-center gap-2"><Briefcase/> 전직 센터</h2>
                          <button onClick={() => setViewMode('main')} className="text-gray-400 hover:text-white">닫기</button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto">
                          {JOBS.map(job => (
                              <button key={job} onClick={() => {
                                  if (player.gold >= 100) {
                                      setPlayer({ ...player, job, gold: player.gold - 100 });
                                      addLog(`${job}로 전직했습니다!`, 'success');
                                      setViewMode('main');
                                  } else {
                                      addLog("전직 비용 100G가 부족합니다.", 'warning');
                                  }
                              }} className={`p-4 rounded border ${player.job === job ? 'bg-blue-900/50 border-blue-500 text-white' : 'bg-gray-800 border-gray-700 hover:bg-gray-700 text-gray-300'}`}>
                                  <div className="font-bold">{job}</div>
                                  <div className="text-xs text-gray-400 mt-1">비용: 100G</div>
                              </button>
                          ))}
                      </div>
                  </div>
              )}
          </div>

          <div className="bg-gray-900 border-t border-gray-800 p-4 z-20 shadow-up">
              {currentEncounter ? (
                  <div className="flex flex-col gap-3 animate-fade-in">
                       <div className="flex gap-2">
                           <input 
                                value={chatInput} 
                                onChange={e => {
                                    setChatInput(e.target.value);
                                    updateActivity(); 
                                }}
                                onKeyPress={e=>e.key==='Enter'&&handleSendMessage()} 
                                className="flex-1 bg-gray-800 border border-gray-700 rounded px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors" 
                                placeholder={currentEncounter.type === 'user' ? "메시지 입력..." : "대화하기 (정보를 물어보세요)..."} 
                            />
                           <button onClick={handleSendMessage} className="bg-blue-600 px-4 rounded hover:bg-blue-500 text-white transition-colors"><Send size={18}/></button>
                           <button onClick={()=>{setCurrentEncounter(null); setNpcTradeMode(false); setNpcInfoMode(false);}} className="bg-gray-700 px-4 rounded hover:bg-gray-600 text-gray-300"><X size={18}/></button>
                       </div>

                       <div className="flex gap-2 mt-1">
                           <button onClick={()=>handleAction('attack')} className="flex-1 bg-red-900/30 hover:bg-red-900/50 border border-red-800 text-red-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                               <Sword size={16}/> 공격
                           </button>
                           
                           {currentEncounter.type === 'monster' && (
                               <button onClick={()=>handleAction('tame')} className="flex-1 bg-green-900/30 hover:bg-green-900/50 border border-green-800 text-green-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                                   <Heart size={16}/> 조련
                               </button>
                           )}

                           {currentEncounter.type === 'npc' && (
                               <>
                                   <button onClick={()=>handleAction('steal')} className="flex-1 bg-yellow-900/30 hover:bg-yellow-900/50 border border-yellow-800 text-yellow-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                                       <HandCoins size={16}/> 훔치기
                                   </button>
                                   <button onClick={()=>{setNpcTradeMode(!npcTradeMode); setNpcInfoMode(false);}} className="flex-1 bg-blue-900/30 hover:bg-blue-900/50 border border-blue-800 text-blue-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                                       <Coins size={16}/> 거래
                                   </button>
                                   <button onClick={()=>{setNpcInfoMode(!npcInfoMode); setNpcTradeMode(false);}} className="flex-1 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-800 text-purple-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                                       <Info size={16}/> 정보
                                   </button>
                               </>
                           )}

                           {currentEncounter.type === 'user' && (
                               <button onClick={()=>handleAction('trade')} className="flex-1 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-800 text-purple-300 py-2 rounded flex justify-center items-center gap-2 transition-all">
                                   <ArrowRightLeft size={16}/> 선물
                               </button>
                           )}
                       </div>
                  </div>
              ) : (
                  <div className="grid grid-cols-4 gap-2">
                      <button onClick={handleExplore} className="bg-gray-800 hover:bg-gray-700 p-3 rounded flex flex-col items-center gap-1 border border-gray-700 transition-all group text-white">
                          <Map size={20} className="text-blue-400 group-hover:scale-110 transition-transform"/> <span className="text-[10px]">탐험</span>
                      </button>
                      <button onClick={() => setViewMode('trade')} className="bg-gray-800 hover:bg-gray-700 p-3 rounded flex flex-col items-center gap-1 border border-gray-700 transition-all group text-white">
                          <ShoppingCart size={20} className="text-yellow-400 group-hover:scale-110 transition-transform"/> <span className="text-[10px]">상점</span>
                      </button>
                      <button onClick={() => setViewMode('travel')} className="bg-gray-800 hover:bg-gray-700 p-3 rounded flex flex-col items-center gap-1 border border-gray-700 transition-all group text-white">
                          <Globe size={20} className="text-purple-400 group-hover:scale-110 transition-transform"/> <span className="text-[10px]">이동</span>
                      </button>
                      <button onClick={() => setViewMode('job')} className="bg-gray-800 hover:bg-gray-700 p-3 rounded flex flex-col items-center gap-1 border border-gray-700 transition-all group text-white">
                          <Briefcase size={20} className="text-green-400 group-hover:scale-110 transition-transform"/> <span className="text-[10px]">전직</span>
                      </button>
                  </div>
              )}
          </div>
      </div>
    </div>
  );
}