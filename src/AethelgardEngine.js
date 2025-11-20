import { setDoc, getDoc, getDocs, addDoc, updateDoc, runTransaction, query, where, collection, doc, serverTimestamp } from 'firebase/firestore';
import { db, getPlayerDocRef, getOnlinePlayerDocRef, getChatRoomId, sendChatMessage, getPublicCollectionRef } from './firebase';

// =================================================================
// --- 1. Constants ---
// =================================================================

export const RACES = ['인간', '엘프', '드워프', '오크', '수인', '마족'];

// 종족별 능력치 및 특성 정의
export const RACE_DATA = {
    '인간': { 
        stats: { str: 10, dex: 10, int: 10, cha: 10 }, 
        hpBonus: 0, 
        desc: '밸런스가 잡힌 종족입니다. 적응력이 뛰어납니다.' 
    },
    '엘프': { 
        stats: { str: 8, dex: 14, int: 14, cha: 12 }, 
        hpBonus: -10, 
        desc: '숲의 주민입니다. 민첩하고 지능이 높습니다.' 
    },
    '드워프': { 
        stats: { str: 14, dex: 8, int: 8, cha: 10 }, 
        hpBonus: 30, 
        desc: '강인한 육체를 가졌습니다. 체력과 힘이 높습니다.' 
    },
    '오크': { 
        stats: { str: 16, dex: 10, int: 6, cha: 6 }, 
        hpBonus: 40, 
        desc: '전투에 특화된 종족입니다. 압도적인 힘을 자랑합니다.' 
    },
    '수인': { 
        stats: { str: 12, dex: 15, int: 8, cha: 10 }, 
        hpBonus: 10, 
        desc: '야수의 감각을 지녔습니다. 빠르고 날렵합니다.' 
    },
    '마족': { 
        stats: { str: 12, dex: 10, int: 15, cha: 8 }, 
        hpBonus: 10, 
        desc: '마계의 힘을 사용합니다. 잠재 마력이 높습니다.' 
    }
};

export const JOBS = ['모험가', '농부', '대장장이', '상인', '용병', '마법사', '정치인', '도둑', '기사', '성직자'];
export const PERSONALITIES = ['친절함', '거만함', '소심함', '호전적', '냉철함', '광기어린', '관대함', '냉소적', '호기심 많음', '게으름', '정직함', '변덕스러움'];
export const MONSTER_TYPES = ['슬라임', '고블린', '드래곤', '늑대', '스켈레톤', '다크 엘프', '오우거'];

// [변경] 안전 구역(isSafe) 속성 추가
export const LOCATIONS = [
    { name: '시작의 마을', terrain: 'grass', color: 'bg-green-700', symbol: '🏡', tileColor: 'bg-lime-700', tileSymbol: '🌳', isSafe: true },
    { name: '엘프 숲', terrain: 'forest', color: 'bg-emerald-800', symbol: '🌲', tileColor: 'bg-emerald-600', tileSymbol: '🌿' },
    { name: '드워프 산맥', terrain: 'mountain', color: 'bg-stone-700', symbol: '🏔️', tileColor: 'bg-stone-500', tileSymbol: '⛰️' },
    { name: '북부 왕국 수도', terrain: 'city', color: 'bg-sky-900', symbol: '🏰', tileColor: 'bg-sky-700', tileSymbol: '🏙️', isSafe: true },
    { name: '마족 영토', terrain: 'lava', color: 'bg-red-900', symbol: '🔥', tileColor: 'bg-red-800', tileSymbol: '🌋' },
];
export const getLocationData = (locationName) => LOCATIONS.find(loc => loc.name === locationName) || LOCATIONS[0];

export const ITEMS = {
    // --- 소비 아이템 ---
    '빵': { type: 'consumable', effect: { type: 'heal', val: 20 }, price: 20, desc: '허기를 채워주는 빵' },
    '사과': { type: 'consumable', effect: { type: 'heal', val: 10 }, price: 10, desc: '신선한 사과' },
    '약초': { type: 'consumable', effect: { type: 'heal', val: 30 }, price: 150, desc: '기본 회복약' },
    '에셀가드 무': { type: 'consumable', effect: { type: 'heal', val: 15 }, price: 25, desc: '특산품' },
    '성수': { type: 'consumable', effect: { type: 'cure_curse' }, price: 500, desc: '저주를 씻어내는 신성한 물' },
    '정화의 부적': { type: 'consumable', effect: { type: 'cure_curse' }, price: 800, desc: '강력한 저주 해제 부적' },

    // --- 장비 아이템 (무기) ---
    '낡은 검': { type: 'equipment', slot: 'mainHand', stats: { str: 2 }, price: 100, desc: '초보자의 검' },
    '철제 검': { type: 'equipment', slot: 'mainHand', stats: { str: 5 }, price: 300, desc: '튼튼한 철검' },
    '미스릴 대검': { type: 'equipment', slot: 'mainHand', stats: { str: 15, dex: -2 }, price: 2000, desc: '가볍고 강력한 대검' },
    '마법 지팡이': { type: 'equipment', slot: 'mainHand', stats: { int: 10 }, price: 500, desc: '마력이 깃든 지팡이' },
    '저주받은 마검': { type: 'equipment', slot: 'mainHand', stats: { str: 25, hp: -20 }, isCursed: true, price: 100, desc: '강력하지만 생명을 갉아먹는다.' },
    
    // --- 장비 아이템 (방어구) ---
    '가죽 갑옷': { type: 'equipment', slot: 'body', stats: { hp: 20, dex: 2 }, price: 200, desc: '가벼운 가죽 갑옷' },
    '판금 갑옷': { type: 'equipment', slot: 'body', stats: { hp: 50, dex: -5 }, price: 1000, desc: '단단하지만 무거운 갑옷' },
    '피에 젖은 망토': { type: 'equipment', slot: 'body', stats: { str: 10, cha: -10 }, isCursed: true, price: 50, desc: '불길한 기운이 감도는 망토' },

    // --- 장비 아이템 (장신구) ---
    '행운의 반지': { type: 'equipment', slot: 'accessory', stats: { cha: 5 }, price: 500, desc: '행운을 가져다준다.' },
    '오우거의 허리띠': { type: 'equipment', slot: 'accessory', stats: { str: 5, hp: 10 }, price: 800, desc: '힘이 솟는다.' },
    
    // --- 기타 ---
    '꽃다발': { type: 'gift', price: 50, desc: '선물용' },
    '동전': { type: 'currency', price: 1, desc: '잡동사니' },
    '오래된 지도': { type: 'quest', price: 500, desc: '퀘스트 아이템' },
    '광석': { type: 'material', price: 80, desc: '대장장이 재료' },
};

export const MARKET_ITEMS = { 
    '빵': { price: 20 },
    '약초': { price: 150 },
    '철제 검': { price: 300 },
    '가죽 갑옷': { price: 200 },
    '성수': { price: 500 },
    '저주받은 마검': { price: 100 }, 
};

export const NPC_MESSAGES = {
    bored: [
        "저기... 듣고 계신가요?",
        "음, 딴 생각을 하시나 보군요.",
        "제 얼굴에 뭐라도 묻었나요?",
        "무슨 생각을 그렇게 골똘히 하시나요?",
        "심심하네요..."
    ],
    leave: [
        "바쁘신 것 같으니 이만 가보겠습니다.",
        "대화가 즐거웠습니다. 그럼 안녕히.",
        "더 이상 할 말이 없으신가 보군요. 갑니다.",
        "다음에 또 뵙죠.",
        "(꾸벅 인사하고 사라진다)"
    ]
};

export const generateId = () => Math.random().toString(36).substr(2, 9);
export const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// [변경] gender 필드 추가
export const DEFAULT_PLAYER_STATE = {
    name: '새로운 모험가',
    race: '인간',
    gender: '남성',
    level: 1,
    hp: 100,
    maxHp: 100,
    gold: 100,
    job: '모험가',
    stats: { str: 10, int: 10, cha: 10, dex: 10 }, 
    baseStats: { str: 10, int: 10, cha: 10, dex: 10 }, 
    skills: { '화술': 1, '검술': 1, '생존': 1 },
    exp: 0,
    inventory: ['낡은 검', '빵', '사과', '성수'], 
    equipment: {
        mainHand: null,
        body: null,
        accessory: null
    },
    location: LOCATIONS[0].name,
    userId: null,
    lastUpdate: Date.now(),
    pets: []
};

// =================================================================
// --- 2. Logic Functions ---
// =================================================================

export const AethelgardEngine = {
    // [변경] gender 인자 추가 및 저장
    createNewPlayer: (userId, name, race, gender) => {
        const raceInfo = RACE_DATA[race] || RACE_DATA['인간'];
        const baseHp = 100 + (raceInfo.hpBonus || 0);
        
        return {
            ...DEFAULT_PLAYER_STATE,
            userId,
            name,
            race,
            gender, // 성별 저장
            hp: baseHp,
            maxHp: baseHp,
            stats: { ...raceInfo.stats },
            baseStats: { ...raceInfo.stats },
        };
    },

    // --- Persistent NPC Logic ---

    // 기존 NPC를 찾거나 새로 생성하여 DB에 저장
    getOrCreateNPC: async (locationName, playerLevel) => {
        const npcsRef = getPublicCollectionRef('npcs');
        
        // 1. 해당 지역의 기존 NPC 검색 (최적화: limit 10)
        // 참고: 복합 쿼리 인덱스 문제로 단순 쿼리 후 JS 필터링이 안전할 수 있음
        // 여기서는 location 필터만 사용
        const q = query(npcsRef, where("location", "==", locationName));
        
        try {
            const snapshot = await getDocs(q);
            const existingNPCs = snapshot.docs.map(doc => ({...doc.data(), id: doc.id}));
            
            // 70% 확률로 기존 NPC와 조우 (NPC가 있다면)
            if (existingNPCs.length > 0 && Math.random() < 0.7) {
                const npc = getRandom(existingNPCs);
                return { ...npc, type: 'npc' }; // type 명시
            }
        } catch (e) {
            console.error("NPC Fetch Error:", e);
        }

        // 2. 기존 NPC가 없거나 새로운 만남인 경우 -> 생성
        const gender = Math.random() > 0.5 ? '남성' : '여성';
        const job = getRandom(JOBS);
        
        // 이름 중복 방지를 위한 간단한 시도 (완벽하진 않음)
        let name = `${getRandom(['알렉스', '베라', '카일', '루나', '그롬', '실비아', '엘릭', '세라', '제롬', '아이린', '빅터', '헤라', '포드', '나미'])} ${getRandom(['스톰', '윈드', '파이어', '스틸', '우드', '문', '선', '스타'])}`;
        
        // 로컬 생성 로직
        const npcData = {
            type: 'npc',
            name: name,
            race: getRandom(RACES), 
            job: job, 
            level: Math.floor(Math.random() * 5) + playerLevel,
            hp: 100 + playerLevel * 10, maxHp: 100 + playerLevel * 10,
            stats: { str: 12, dex: 12, int: 12, cha: 12 },
            equipment: { mainHand: '철제 검', body: '가죽 갑옷', accessory: null }, // 간단화
            inventory: ['빵', '사과', '약초'],
            personality: getRandom(PERSONALITIES),
            gender: gender, 
            age: Math.floor(Math.random() * 40) + 18,
            profile: { 
                b: Math.floor(Math.random() * 30) + 70, 
                w: Math.floor(Math.random() * 25) + 55, 
                h: Math.floor(Math.random() * 20) + 80 
            },
            location: locationName,
            relationships: {}, // { userId: { favorability: 0, knownFacts: [], lastMet: ts } }
            createdAt: serverTimestamp()
        };

        try {
            // DB에 저장
            const docRef = await addDoc(npcsRef, npcData);
            return { ...npcData, id: docRef.id };
        } catch (e) {
            console.error("NPC Save Error:", e);
            // DB 저장 실패 시 로컬 객체라도 반환
            return { ...npcData, id: generateId() };
        }
    },

    // 몬스터 생성 (휘발성)
    createMonster: (playerLevel) => {
        const mType = getRandom(MONSTER_TYPES);
        return {
            id: generateId(), type: 'monster', name: `야생의 ${mType}`, race: '몬스터',
            level: Math.floor(Math.random() * 5) + playerLevel, hp: 50 + playerLevel * 15, maxHp: 50 + playerLevel * 15,
            stats: { str: 10 + playerLevel * 2, dex: 10 + playerLevel, int: 5, cha: 1 },
            equipment: { mainHand: null, body: null, accessory: null },
            personality: getRandom(PERSONALITIES), 
            gender: '불명', age: '?', job: '몬스터',
            profile: { b: '?', w: '?', h: '?' },
            inventory: [] 
        };
    },

    // NPC와의 상호작용 기록 업데이트
    updateNPCMemory: async (npcId, userId, userName, interactionType, text = "") => {
        if (!npcId || !userId) return;
        
        const npcRef = doc(getPublicCollectionRef('npcs'), npcId);
        
        try {
            await runTransaction(db, async (transaction) => {
                const npcDoc = await transaction.get(npcRef);
                if (!npcDoc.exists()) return;

                const data = npcDoc.data();
                const relationships = data.relationships || {};
                const userRel = relationships[userId] || { favorability: 0, knownFacts: [], lastMet: 0, name: userName };

                // 호감도 변경 로직
                if (interactionType === 'chat') userRel.favorability += 1;
                if (interactionType === 'trade') userRel.favorability += 3;
                if (interactionType === 'attack') userRel.favorability -= 20;
                if (interactionType === 'gift') userRel.favorability += 10;
                
                // 대화 내용 요약 저장 (최신 3개만)
                if (text && interactionType === 'chat') {
                    const memories = userRel.memories || [];
                    memories.push({ text: text.substring(0, 50), timestamp: Date.now() });
                    if (memories.length > 3) memories.shift();
                    userRel.memories = memories;
                }

                userRel.lastMet = Date.now();
                userRel.name = userName; // 이름 최신화

                relationships[userId] = userRel;
                transaction.update(npcRef, { relationships });
            });
        } catch (e) {
            console.error("Memory Update Error:", e);
        }
    },

    // 정보 구매 로직
    buyNPCInfo: async (player, npc, targetUserId) => {
        if (player.gold < 100) return { success: false, msg: "골드가 부족합니다. (100G 필요)" };

        // NPC가 해당 유저를 아는지 확인
        const relationships = npc.relationships || {};
        const targetData = relationships[targetUserId];

        if (!targetData) {
             return { success: false, msg: "그 사람에 대해서는 잘 모릅니다." };
        }

        // 골드 차감 및 정보 제공
        const newPlayer = { ...player, gold: player.gold - 100 };
        
        // 정보 문구 생성
        let infoMsg = `${targetData.name}님에 대한 정보입니다.\n`;
        infoMsg += `- 호감도: ${targetData.favorability}\n`;
        if (targetData.memories && targetData.memories.length > 0) {
            infoMsg += `- 최근 기억: "${targetData.memories[targetData.memories.length-1].text}"라고 말하더군요.`;
        } else {
            infoMsg += `- 별다른 대화는 나누지 않았습니다.`;
        }

        return { success: true, newPlayer, msg: infoMsg };
    },

    // 아이템 사용 로직
    useItem: (player, itemIndex) => {
        const itemName = player.inventory[itemIndex];
        const itemData = ITEMS[itemName];
        let newPlayer = { ...player };
        let log = "";
        let type = "normal";

        if (!itemData) return { newPlayer, log: "알 수 없는 아이템입니다.", type: "danger" };

        if (itemData.type === 'consumable') {
            newPlayer.inventory.splice(itemIndex, 1);
            
            if (itemData.effect.type === 'heal') {
                const healAmount = itemData.effect.val;
                newPlayer.hp = Math.min(newPlayer.maxHp, newPlayer.hp + healAmount);
                log = `${itemName}을(를) 사용하여 체력을 ${healAmount} 회복했습니다.`;
                type = "success";
            } 
            else if (itemData.effect.type === 'cure_curse') {
                let curedCount = 0;
                Object.keys(newPlayer.equipment).forEach(slot => {
                    const equippedName = newPlayer.equipment[slot];
                    if (equippedName && ITEMS[equippedName].isCursed) {
                        const unequipRes = AethelgardEngine.unequipItem(newPlayer, slot, true);
                        newPlayer = unequipRes.newPlayer;
                        curedCount++;
                    }
                });

                if (curedCount > 0) {
                    log = `신성한 힘이 저주를 정화했습니다! ${curedCount}개의 저주받은 장비가 해제되었습니다.`;
                    type = "success";
                } else {
                    log = "해제할 저주가 없습니다. 아이템만 소모되었습니다...";
                    type = "warning";
                }
            }
        } else if (itemData.type === 'equipment') {
            const result = AethelgardEngine.equipItem(newPlayer, itemIndex);
            return result;
        } else {
            log = "사용할 수 없는 아이템입니다.";
        }

        return { newPlayer, log, type };
    },

    // 장비 장착
    equipItem: (player, itemIndex) => {
        const itemName = player.inventory[itemIndex];
        const itemData = ITEMS[itemName];
        
        if (!itemData || itemData.type !== 'equipment') {
            return { newPlayer: player, log: "장착할 수 없는 아이템입니다.", type: "warning" };
        }

        let newPlayer = { ...player };
        if (!newPlayer.baseStats) newPlayer.baseStats = { ...newPlayer.stats };

        const slot = itemData.slot;
        const currentEquipped = newPlayer.equipment[slot];

        if (currentEquipped) {
            const unequipRes = AethelgardEngine.unequipItem(newPlayer, slot);
            if (!unequipRes.success) {
                return { newPlayer: player, log: unequipRes.log, type: "danger" };
            }
            newPlayer = unequipRes.newPlayer;
        }

        const freshIndex = newPlayer.inventory.indexOf(itemName); 
        if (freshIndex === -1) return { newPlayer, log: "아이템을 찾을 수 없습니다.", type: "danger" };

        newPlayer.inventory.splice(freshIndex, 1);
        newPlayer.equipment[slot] = itemName;

        if (itemData.stats) {
            Object.keys(itemData.stats).forEach(stat => {
                newPlayer.stats[stat] = (newPlayer.stats[stat] || 0) + itemData.stats[stat];
            });
        }

        let logMsg = `${itemName}을(를) 장착했습니다.`;
        if (itemData.isCursed) logMsg += " (불길한 기운이 느껴집니다...)";

        return { newPlayer, log: logMsg, type: itemData.isCursed ? "danger" : "success" };
    },

    // 장비 해제
    unequipItem: (player, slot, force = false) => {
        let newPlayer = { ...player };
        const itemName = newPlayer.equipment[slot];
        
        if (!itemName) return { success: false, newPlayer, log: "장착된 아이템이 없습니다." };

        const itemData = ITEMS[itemName];
        
        if (itemData.isCursed && !force) {
            return { success: false, newPlayer, log: "저주에 걸려 장비를 해제할 수 없습니다! 성수나 부적이 필요합니다." };
        }

        newPlayer.equipment[slot] = null;
        newPlayer.inventory.push(itemName);

        if (itemData.stats) {
            Object.keys(itemData.stats).forEach(stat => {
                newPlayer.stats[stat] = (newPlayer.stats[stat] || 0) - itemData.stats[stat];
            });
        }

        return { success: true, newPlayer, log: `${itemName} 장착을 해제했습니다.` };
    },
    
    // AI 대화 생성 (관계도 반영)
    generateAIResponse: async (target, input, player, apiKey = "") => {
        if (!apiKey) {
            const dialogues = {
                '친절함': ["안녕하세요!", "좋은 날씨네요.", "반갑습니다."],
                '거만함': ["비켜라.", "뭘 보나?", "한심하군."],
                '소심함': ["...", "저기...", "무서워요."],
                '호전적': ["덤벼라!", "싸우자!", "약해보이는군."],
                'default': ["...", "응?", "할 말 있나?"]
            };
            const list = dialogues[target.personality] || dialogues['default'];
            return `${getRandom(list)} (Tip: 설정에서 API 키를 등록하면 AI와 대화할 수 있습니다)`;
        }

        // 관계 정보 추출
        const relationships = target.relationships || {};
        const myRel = relationships[player.userId] || { favorability: 0, memories: [] };
        
        // 다른 유저 정보 요약 (컨텍스트 주입)
        const knownUsers = Object.keys(relationships)
            .filter(uid => uid !== player.userId)
            .map(uid => relationships[uid].name)
            .join(', ');

        const systemPrompt = `
          [역할] 당신은 판타지 RPG의 NPC '${target.name}'입니다.
          - 종족: ${target.race}, 직업: ${target.job}, 성격: ${target.personality}, 나이: ${target.age}
          - 현재 위치: ${target.location}
          
          [플레이어 정보]
          - 이름: ${player.name} (직업: ${player.job})
          - 당신과의 친밀도: ${myRel.favorability} (높을수록 친함, 음수는 적대)
          - 과거 대화 기억: ${myRel.memories.map(m => m.text).join(' / ')}
          
          [아는 사람들]
          - ${knownUsers || "아직 아는 사람이 없음"}
          
          [지시사항]
          - 질문 '${input}'에 대해 당신의 성격과 플레이어와의 관계(친밀도)를 바탕으로 대답하세요.
          - 플레이어가 다른 유저에 대해 물어보면 [아는 사람들] 정보를 바탕으로 대답하세요.
          - 아는 사람이 아니면 모른다고 하세요.
          - 짧게(2문장 이내) 대답하세요.
        `;

        try {
            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ parts: [{ text: systemPrompt }] }] })
                }
            );
            const data = await response.json();
            return data.candidates?.[0]?.content?.parts?.[0]?.text || "(침묵)";
        } catch (error) {
            return "(AI 연결 오류)";
        }
    },

    processPvpAttack: async (attacker, targetUser) => {
        if (!attacker || !targetUser || !targetUser.userId) return { success: false, log: "대상을 찾을 수 없습니다." };
        
        const targetRef = getPlayerDocRef(targetUser.userId);
        const damage = Math.max(1, (attacker.stats.str * 2) - (targetUser.stats?.dex || 5) + Math.floor(Math.random() * 10));
        const roomId = getChatRoomId(attacker.userId, targetUser.userId);

        try {
            await runTransaction(db, async (transaction) => {
                const targetDoc = await transaction.get(targetRef);
                if (!targetDoc.exists()) throw "Target does not exist";
                
                const currentHp = targetDoc.data().hp || 100;
                const newHp = Math.max(0, currentHp - damage);
                
                transaction.update(targetRef, { hp: newHp });
            });

            await sendChatMessage(roomId, 'system', 'System', `⚔️ [전투] ${attacker.name}님이 ${targetUser.name}님을 공격하여 ${damage}의 피해를 입혔습니다!`, 'attack');

            return { success: true, damage, log: `${targetUser.name}에게 ${damage}의 피해를 입혔습니다!` };
        } catch (e) {
            console.error("PVP Error:", e);
            return { success: false, log: "공격 처리 중 오류가 발생했습니다." };
        }
    },

    handleGameAction: (actionType, target, player) => {
        let newPlayer = { ...player };
        let newTarget = { ...target };
        let log = "";
        let logType = 'normal';
        let encounterEnd = false;

        if (actionType === 'attack') {
            const dmg = Math.floor(player.stats.str * 1.5 + Math.random() * 10);
            newTarget.hp -= dmg;
            log = `${target.name}에게 ${dmg} 피해!`;
            
            // NPC 관계 악화
            if (target.type === 'npc') {
                AethelgardEngine.updateNPCMemory(target.id, player.userId, player.name, 'attack');
            }

            if (newTarget.hp <= 0) {
                log += ` 승리!`;
                newPlayer.exp += 20;
                newPlayer.gold += 50 + (target.level * 10);
                encounterEnd = true;
                
                if (target.equipment) {
                    Object.values(target.equipment).forEach(item => {
                        if (item && Math.random() < 0.2) {
                            newPlayer.inventory.push(item);
                            log += ` [전리품: ${item}]`;
                        }
                    });
                }
            } else {
                const counterDmg = Math.max(1, Math.floor(target.stats?.str || 10) - (player.stats.dex / 2));
                newPlayer.hp -= counterDmg;
                log += ` (반격 -${counterDmg} HP)`;
            }
        } else if (actionType === 'tame') {
            if (target.type !== 'monster') {
                log = "사람을 조련할 수는 없습니다!";
                logType = 'warning';
            } else {
                const success = Math.random() > 0.3; // 70% 성공 확률로 변경
                if (success) {
                    newPlayer.pets = newPlayer.pets || [];
                    newPlayer.pets.push(target.name); // 이름만 저장하여 간단하게
                    log = `${target.name} 조련 성공! 이제 당신의 동료입니다. (현재 펫: ${newPlayer.pets.join(', ')})`;
                    logType = 'success';
                    encounterEnd = true;
                } else {
                    log = "조련 실패! 녀석이 화를 냅니다.";
                    logType = 'danger';
                    newPlayer.hp -= 10;
                }
            }
        } else if (actionType === 'steal') {
            if (target.type === 'monster') {
                 log = "몬스터에게서는 훔칠 수 없습니다.";
                 logType = 'warning';
            } else {
                 const roll = Math.random() * player.stats.dex;
                 if (roll > 10) { // 성공 조건 15 -> 10 으로 완화
                     const gold = Math.floor(Math.random() * 50) + 10;
                     newPlayer.gold += gold;
                     log = `성공! ${gold}G를 슬쩍했습니다.`;
                     logType = 'success';
                     if (target.type === 'npc') {
                        // 관계 악화
                        AethelgardEngine.updateNPCMemory(target.id, player.userId, player.name, 'attack'); // attack type decreases favor
                     }
                     newTarget.favorability = (newTarget.favorability || 0) - 20;
                 } else {
                     log = "들켰습니다! 경비병이 달려옵니다.";
                     newTarget.favorability = (newTarget.favorability || 0) - 50;
                     if (target.type === 'npc') {
                        AethelgardEngine.updateNPCMemory(target.id, player.userId, player.name, 'attack');
                     }
                     logType = 'danger';
                     newPlayer.hp -= 20;
                 }
            }
        }

        return { newPlayer, newTarget, log, type: logType, encounterEnd };
    },

    passTime: (player, worldTime) => {
        let { time, day } = worldTime;
        if (time === '아침') time = '점심';
        else if (time === '점심') time = '저녁';
        else { time = '아침'; day++; }
        
        return { 
            newPlayer: { ...player, hp: Math.min(player.maxHp, player.hp + 5) }, 
            newWorldTime: { day, time } 
        };
    },

    savePlayerState: async (player) => {
        if (!db || !player.userId) return;
        try {
            await setDoc(getPlayerDocRef(player.userId), player, { merge: true });
        } catch (e) { console.error(e); }
    },

    updateOnlineStatus: async (player) => {
        if (!db || !player.userId) return;
        try {
            await setDoc(getOnlinePlayerDocRef(player.userId), {
                name: player.name,
                job: player.job,
                race: player.race,
                level: player.level,
                location: player.location,
                equipment: player.equipment, 
                lastSeen: Date.now(),
                userId: player.userId
            }, { merge: true });
        } catch (e) { console.error(e); }
    },
    
    handleTravel: (player, worldTime, locationName, travelType) => {
         let newPlayer = { ...player };
         if (travelType === 'carriage') {
             if (player.gold < 50) return { newPlayer, log: '돈이 부족합니다.', type: 'warning' };
             newPlayer.gold -= 50;
             newPlayer.location = locationName;
             return { newPlayer, log: '마차로 편안하게 이동했습니다.', type: 'success', newWorldTime: worldTime };
         }
         return { newPlayer, log: '도보로 이동합니다. 몬스터를 만날 수도 있습니다.', type: 'normal' };
    }
};