import React, { useState, useEffect, useRef } from 'react';

const API_URL =
    import.meta.env.VITE_API_URL ||
    'https://korus.app.n8n.cloud/webhook/c95ecfbf-e6b5-4075-a556-3addb96401d6';

interface Message {
    role: 'user' | 'assistant' | 'system' | 'error';
    content: string;
}

const ChatApp: React.FC = () => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const textAreaRef = useRef<HTMLTextAreaElement>(null);

    // Sync scroll on message update
    useEffect(() => {
        if (textAreaRef.current) {
            textAreaRef.current.scrollTop = textAreaRef.current.scrollHeight;
        }
    }, [messages]);

    // Fetch initial messages or check endpoint availability
    useEffect(() => {
        fetchMessages();
    }, []);

    const fetchMessages = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetch(API_URL, { method: 'GET' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const contentType = response.headers.get('content-type') || '';
            const payload = contentType.includes('application/json')
                ? await response.json()
                : await response.text();

            if (Array.isArray(payload)) {
                setMessages(payload.map(m => ({ role: 'assistant', content: m.msg || m.content || JSON.stringify(m) })));
            } else if (typeof payload === 'string' && payload.trim()) {
                setMessages([{ role: 'assistant', content: payload }]);
            }
        } catch (err) {
            console.error('GET failed or unsupported', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMsg = input.trim();
        const userMessage: Message = { role: 'user', content: userMsg };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);
        setError(null);

        const tryRequest = async (method: 'POST' | 'GET') => {
            const options: RequestInit = {
                method,
                headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
            };

            let url = API_URL;
            if (method === 'POST') {
                options.body = JSON.stringify({ msg: userMsg });
            } else {
                const params = new URLSearchParams({ msg: userMsg });
                url = `${API_URL}?${params.toString()}`;
            }

            const response = await fetch(url, options);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            } else {
                return await response.text();
            }
        };

        try {
            let data;
            try {
                data = await tryRequest('POST');
            } catch (err) {
                console.warn('POST failed, trying GET fallback...', err);
                data = await tryRequest('GET');
            }

            const botContent = typeof data === 'string'
                ? data
                : (data.output || data.msg || data.message || JSON.stringify(data));

            setMessages(prev => [...prev, { role: 'assistant', content: botContent }]);
        } catch (err) {
            console.error('Request failed:', err);
            setError('Connection failure. Check webhook CORS settings.');
            setMessages(prev => [...prev, { role: 'error', content: 'System: Connection failure.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => {
        setInput('');
    };

    const formattedHistory = messages
        .map(m => `${m.role.toUpperCase()}: ${m.content}`)
        .join('\n\n');

    return (
        <div className="flex flex-col h-screen max-w-4xl mx-auto p-4 font-sans text-gray-800 bg-gray-50">
            <header className="mb-6">
                <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">
                    Chat de consultas KORUS
                </h1>
                <p className="text-gray-500 text-sm mt-1">Chat para la resolución rápida de las dudas y consultas de los clientes sobre sus pólizas</p>
            </header>

            {/* Chat History */}
            <div className="flex-1 mb-4 relative">
                <textarea
                    ref={textAreaRef}
                    readOnly
                    value={formattedHistory || '¡Bienvenido!\n¿En qué puedo ayudarte?'}
                    className="w-full h-full p-6 rounded-2xl border-none shadow-inner bg-white text-gray-700 resize-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 overflow-y-auto font-mono text-sm leading-relaxed"
                    placeholder="Chat history will appear here..."
                />
                {isLoading && (
                    <div className="absolute top-4 right-4 animate-pulse text-blue-500 flex items-center gap-2 text-xs font-semibold">
                        <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></span>
                        Processing...
                    </div>
                )}
            </div>

            {/* Error State */}
            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm flex items-center">
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    {error}
                </div>
            )}

            {/* Input Area */}
            <div className="bg-white p-4 rounded-2xl shadow-lg border border-gray-100">
                <div className="flex gap-4">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                        placeholder="Escribe tu mensaje aquí..."
                        className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        disabled={isLoading}
                    />

                    <div className="flex gap-2">
                        <button
                            onClick={handleCancel}
                            className="px-6 py-3 text-gray-600 font-medium hover:bg-gray-100 rounded-xl transition-all"
                        >
                            CANCELAR
                        </button>
                        <button
                            onClick={handleSend}
                            disabled={isLoading || !input.trim()}
                            className={`px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-md hover:shadow-lg transform hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}
                        >
                            {isLoading ? '...' : 'ENVIAR'}
                        </button>
                    </div>
                </div>
            </div>

            <footer className="mt-4 text-center text-xs text-gray-400">
                Desarrollado por Arkusnexus
            </footer>
        </div>
    );
};

export default ChatApp;
