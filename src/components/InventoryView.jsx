import React from 'react';
import { Backpack, Shield, Skull } from 'lucide-react';
import { ITEMS } from '../AethelgardEngine';

const InventoryView = ({ player, onClose, onUnequip, onUseItem }) => {
    return (
        <div className="h-full flex flex-col p-4 bg-gray-900 text-white">
            <div className="flex justify-between mb-4">
                <h2 className="text-xl font-bold text-blue-400 flex items-center gap-2"><Backpack /> 장비 & 인벤토리</h2>
                <button onClick={onClose} className="text-gray-400 hover:text-white">닫기</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1 overflow-hidden">
                {/* 장비창 */}
                <div className="bg-gray-800 p-4 rounded border border-gray-700 flex flex-col">
                    <h3 className="text-sm font-bold text-gray-400 mb-4 flex items-center gap-2"><Shield size={16} /> 착용 장비</h3>
                    <div className="space-y-3">
                        {['mainHand', 'body', 'accessory'].map(slot => {
                            const itemName = player.equipment[slot];
                            const itemData = itemName ? ITEMS[itemName] : null;
                            return (
                                <div key={slot} className="flex items-center justify-between bg-gray-700/50 p-3 rounded border border-gray-600">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded flex items-center justify-center text-2xl ${itemData?.isCursed ? 'bg-purple-900/50' : 'bg-gray-800'}`}>
                                            {slot === 'mainHand' ? '🗡️' : slot === 'body' ? '🛡️' : '💍'}
                                        </div>
                                        <div>
                                            <div className="text-xs text-gray-400 uppercase">{slot}</div>
                                            <div className={`${itemData?.isCursed ? 'text-purple-400' : 'text-white'} font-medium`}>
                                                {itemName || '비어있음'} {itemData?.isCursed && <Skull size={12} className="inline" />}
                                            </div>
                                        </div>
                                    </div>
                                    {itemName && (
                                        <button onClick={() => onUnequip(slot)} className="text-xs bg-red-900/50 text-red-300 px-2 py-1 rounded hover:bg-red-900">해제</button>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-6 p-3 bg-black/30 rounded text-sm space-y-1">
                        <h4 className="text-gray-400 font-bold mb-2">현재 능력치</h4>
                        <div className="flex justify-between"><span>힘 (STR)</span> <span className="text-yellow-400">{player.stats.str}</span></div>
                        <div className="flex justify-between"><span>민첩 (DEX)</span> <span className="text-green-400">{player.stats.dex}</span></div>
                        <div className="flex justify-between"><span>지능 (INT)</span> <span className="text-blue-400">{player.stats.int}</span></div>
                        <div className="flex justify-between"><span>매력 (CHA)</span> <span className="text-pink-400">{player.stats.cha}</span></div>
                    </div>
                </div>

                {/* 인벤토리 */}
                <div className="bg-gray-800 p-4 rounded border border-gray-700 flex flex-col overflow-hidden">
                    <h3 className="text-sm font-bold text-gray-400 mb-2 flex items-center gap-2"><Backpack size={16} /> 가방 ({player.inventory.length}개)</h3>
                    <div className="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-thin">
                        {player.inventory.length === 0 && <div className="text-gray-500 text-center py-4">가방이 비었습니다.</div>}
                        {player.inventory.map((item, idx) => {
                            const itemData = ITEMS[item];
                            return (
                                <div key={idx} className="flex items-center justify-between bg-gray-700 p-2 rounded hover:bg-gray-600 transition-colors">
                                    <div className="flex flex-col">
                                        <span className={`font-medium ${itemData?.isCursed ? 'text-purple-400' : 'text-gray-200'}`}>{item}</span>
                                        <span className="text-[10px] text-gray-400">{itemData?.desc}</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => onUseItem(idx)}
                                            className={`text-xs px-2 py-1 rounded ${itemData?.type === 'equipment' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-green-600 hover:bg-green-500'}`}
                                        >
                                            {itemData?.type === 'equipment' ? '장착' : '사용'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InventoryView;