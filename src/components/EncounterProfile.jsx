import React, { memo } from 'react';

const EncounterProfile = memo(({ target, currentUserId }) => {
    if (!target) return null;
    
    const isUser = target.type === 'user';
    const isMonster = target.type === 'monster';
    const showThreeSizes = !isUser && !isMonster && target.profile && target.gender !== '남성';
    
    const rel = !isUser && !isMonster && target.relationships && target.relationships[currentUserId];
    const favorability = rel ? rel.favorability : 0;
    const favorText = favorability > 20 ? '매우 친함' : favorability > 5 ? '우호적' : favorability < -10 ? '적대적' : '중립';
    const favorColor = favorability > 5 ? 'text-green-400' : favorability < -10 ? 'text-red-400' : 'text-gray-400';

    return (
        <div className="bg-gray-800 border border-gray-700 p-4 rounded-lg mb-4 shadow-lg">
            <div className="flex items-start gap-4">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl shrink-0 ${isMonster ? 'bg-red-900 text-red-200' : 'bg-blue-900 text-blue-200'}`}>
                    {isMonster ? '👾' : isUser ? '👤' : '🙂'}
                </div>
                <div className="flex-1">
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${isMonster ? 'text-red-400' : 'text-white'}`}>
                        {target.name} 
                        <span className="text-xs font-normal px-2 py-0.5 bg-gray-700 rounded text-gray-300">Lv.{target.level} {target.job || target.race}</span>
                    </h3>
                    
                    {!isUser && !isMonster && (
                        <div className="text-xs text-gray-400 mt-1 grid grid-cols-2 gap-x-4">
                            <div>성별: {target.gender} / 나이: {target.age}세</div>
                            {showThreeSizes && (
                                <div>B/W/H: {target.profile.b}-{target.profile.w}-{target.profile.h}</div>
                            )}
                            <div className={`mt-1 col-span-2 font-bold ${favorColor}`}>관계: {favorText} ({favorability})</div>
                        </div>
                    )}

                    {target.equipment && (
                        <div className="mt-3 p-2 bg-gray-900/50 rounded text-xs">
                            <div className="text-gray-500 mb-1 font-bold">착용 장비</div>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="flex items-center gap-1"><span className="text-gray-600">🗡️</span> {target.equipment.mainHand || '-'}</div>
                                <div className="flex items-center gap-1"><span className="text-gray-600">🛡️</span> {target.equipment.body || '-'}</div>
                            </div>
                        </div>
                    )}
                    
                    {!isUser && <div className="mt-2 text-xs italic text-gray-500">"{target.personality} 성격인 것 같다."</div>}
                </div>
            </div>
        </div>
    );
}, (prev, next) => prev.target.id === next.target.id && prev.target.relationships?.[prev.currentUserId]?.favorability === next.target.relationships?.[next.currentUserId]?.favorability);

export default EncounterProfile;