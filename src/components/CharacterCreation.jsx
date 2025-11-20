import React, { useState } from 'react';
import { RACES, RACE_DATA } from '../AethelgardEngine';

const CharacterCreation = ({ onComplete }) => {
    const [name, setName] = useState('');
    const [race, setRace] = useState('인간');
    const [gender, setGender] = useState('남성');
    const [hoveredRace, setHoveredRace] = useState(null);

    const handleSubmit = () => {
        if (!name.trim()) return;
        onComplete(name, race, gender);
    };

    return (
        <div className="flex flex-col items-center justify-center h-full p-8 bg-gray-950 text-white overflow-y-auto">
            <h2 className="text-3xl font-bold mb-6 text-blue-400">캐릭터 생성</h2>
            <div className="w-full max-w-2xl space-y-6">
                <div>
                    <label className="block text-sm text-gray-400 mb-2 font-bold">이름</label>
                    <input 
                        className="bg-gray-800 p-4 rounded w-full text-white border border-gray-700 focus:border-blue-500 outline-none transition-colors" 
                        placeholder="모험가의 이름을 입력하세요" 
                        value={name}
                        onChange={e => setName(e.target.value)}
                    />
                </div>

                <div>
                    <label className="block text-sm text-gray-400 mb-2 font-bold">성별</label>
                    <div className="flex gap-4">
                        {['남성', '여성'].map(g => (
                            <button
                                key={g}
                                onClick={() => setGender(g)}
                                className={`flex-1 p-3 rounded border transition-all font-bold ${gender === g ? 'bg-blue-900/50 border-blue-500 ring-2 ring-blue-500/50 text-white' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'}`}
                            >
                                {g}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="block text-sm text-gray-400 mb-2 font-bold">종족 선택</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {RACES.map(r => (
                            <button 
                                key={r} 
                                onClick={() => setRace(r)}
                                onMouseEnter={() => setHoveredRace(r)}
                                onMouseLeave={() => setHoveredRace(null)}
                                className={`p-3 rounded border text-left transition-all ${race === r ? 'bg-blue-900/50 border-blue-500 ring-2 ring-blue-500/50' : 'bg-gray-800 border-gray-700 hover:bg-gray-700'}`}
                            >
                                <div className="font-bold text-sm">{r}</div>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-gray-900 p-4 rounded border border-gray-800 min-h-[120px]">
                    {hoveredRace || race ? (
                        <>
                            <h3 className="text-lg font-bold text-blue-300 mb-1">{hoveredRace || race}</h3>
                            <p className="text-sm text-gray-400 mb-3">{RACE_DATA[hoveredRace || race].desc}</p>
                            <div className="grid grid-cols-4 gap-2 text-xs">
                                {Object.entries(RACE_DATA[hoveredRace || race].stats).map(([key, val]) => (
                                    <div key={key} className="bg-gray-800 p-2 rounded text-center">
                                        <div className="text-gray-500 uppercase">{key}</div>
                                        <div className="font-bold">{val}</div>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="text-gray-600 text-center pt-8">종족을 선택하여 정보를 확인하세요.</div>
                    )}
                </div>

                <button 
                    onClick={handleSubmit}
                    disabled={!name.trim()}
                    className={`w-full py-4 rounded font-bold text-lg transition-all ${name.trim() ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/20' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}`}
                >
                    모험 시작하기
                </button>
            </div>
        </div>
    );
};

export default CharacterCreation;