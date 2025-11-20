import React from 'react';
import { Settings, X } from 'lucide-react';

const SettingsModal = ({ apiKey, setApiKey, onSave, onClose }) => {
    return (
        <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-gray-800 p-6 rounded-lg w-full max-w-md border border-gray-700 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Settings /> 설정</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white"><X /></button>
                </div>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm text-gray-400 mb-1">Google Gemini API Key</label>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white focus:border-blue-500 focus:outline-none"
                            placeholder="AI 대화를 위한 키 입력..."
                        />
                    </div>
                    <button
                        onClick={() => onSave(apiKey)}
                        className="w-full bg-blue-600 hover:bg-blue-500 py-2 rounded font-bold text-white transition-colors"
                    >
                        저장하기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;