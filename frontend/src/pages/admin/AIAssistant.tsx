import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, Send, Sparkles, User, RefreshCw, 
  ShieldCheck, Zap
} from 'lucide-react';
import { analyticsService } from '../../services/api';
import { AIAssistantResponse } from '../../types';
import { useToast } from '../../components/common/Toast';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  breakdown?: Record<string, any>;
  dataTable?: Array<Record<string, any>>;
  suggestedFollowups?: string[];
}

const SAMPLE_PROMPTS = [
  "Today's sales evlo?",
  "Which products are low stock?",
  "Which product sold the most?",
  "Show pending orders",
  "Which products are expiring soon?",
  "What is this month's revenue?",
  "Which products are slow moving?",
  "How much did we sell today?",
  "What is this month's profit?",
  "Which category generated the highest sales?",
  "How much stock do we have?"
];

export const AIAssistant: React.FC = () => {
  const { addToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Hello Admin! I am your **Smart Store AI Assistant**.\n\nI have direct read access to your store's live SQLite database. Ask me any real-time operational or analytical question in English or Tanglish (e.g., *'Today's sales evlo?'*, *'Show pending orders'*, *'Which products are low stock?'*).",
      timestamp: new Date(),
      suggestedFollowups: [
        "Today's sales evlo?",
        "Show pending orders",
        "Which products are low stock?",
        "What is this month's revenue?"
      ]
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = async (queryText?: string) => {
    const textToSend = queryText || inputText;
    if (!textToSend.trim() || loading) return;

    const userMsgId = Date.now().toString();
    const newMessages: ChatMessage[] = [
      ...messages,
      {
        id: userMsgId,
        sender: 'user',
        text: textToSend.trim(),
        timestamp: new Date()
      }
    ];

    setMessages(newMessages);
    setInputText('');
    setLoading(true);

    try {
      const res: AIAssistantResponse = await analyticsService.queryAIAssistant(textToSend.trim());
      
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: res.answer,
        timestamp: new Date(),
        breakdown: res.calculation_breakdown,
        dataTable: res.data_table,
        suggestedFollowups: res.suggested_followups
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to process query');
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          text: "I encountered an error accessing the database. Please try asking your question again.",
          timestamp: new Date()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 flex flex-col h-[calc(100vh-6rem)]">
      
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xl border border-slate-800 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500/20 text-emerald-400 rounded-xl flex items-center justify-center border border-emerald-500/30">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-white">AI Store Assistant</h1>
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Live SQL Connected
              </span>
            </div>
            <p className="text-xs text-slate-400">Natural-Language Business Intelligence for Store Operations</p>
          </div>
        </div>

        <button
          onClick={() => {
            setMessages([
              {
                id: 'welcome',
                sender: 'assistant',
                text: "Chat cleared! How can I assist with your store analytics today?",
                timestamp: new Date(),
                suggestedFollowups: [
                  "How much did we sell today?",
                  "What is this month's profit?",
                  "Which products need restocking?"
                ]
              }
            ]);
          }}
          className="text-slate-400 hover:text-slate-200 text-xs font-semibold px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer border border-slate-700"
        >
          Clear Chat
        </button>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        
        {/* Messages Feed */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
              >
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                  isUser 
                    ? 'bg-emerald-600 text-white shadow-md' 
                    : 'bg-slate-900 text-emerald-400 border border-slate-800 shadow-sm'
                }`}>
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                {/* Message Bubble */}
                <div className={`max-w-2xl space-y-3 ${isUser ? 'items-end text-right' : 'items-start text-left'}`}>
                  
                  <div className={`p-4 rounded-2xl text-xs leading-relaxed ${
                    isUser
                      ? 'bg-emerald-600 text-white font-medium rounded-tr-xs shadow-md'
                      : 'bg-slate-50 text-slate-800 border border-slate-200/80 rounded-tl-xs shadow-xs'
                  }`}>
                    {/* Render basic markdown bold formatting */}
                    <div className="space-y-2 whitespace-pre-line">
                      {msg.text}
                    </div>
                  </div>

                  {/* Calculation Breakdown Cards (if provided) */}
                  {msg.breakdown && (
                    <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 text-xs grid grid-cols-2 gap-2 text-left animate-in fade-in duration-200">
                      {Object.entries(msg.breakdown).map(([k, v]) => (
                        <div key={k} className="bg-slate-800/80 p-2 rounded-lg">
                          <span className="text-[10px] text-slate-400 uppercase font-bold block">{k}</span>
                          <span className="text-xs font-black text-emerald-400 mt-0.5 block">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Data Table Preview (if provided) */}
                  {msg.dataTable && msg.dataTable.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs text-left animate-in fade-in duration-200">
                      <div className="overflow-x-auto max-h-56">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[9px]">
                            <tr>
                              {Object.keys(msg.dataTable[0]).map((header) => (
                                <th key={header} className="py-2 px-3">{header}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {msg.dataTable.map((row, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                {Object.values(row).map((val, cIdx) => (
                                  <td key={cIdx} className="py-2 px-3 font-semibold">{String(val)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Suggested Followups */}
                  {msg.suggestedFollowups && msg.suggestedFollowups.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 text-left">
                      {msg.suggestedFollowups.map((sf, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendMessage(sf)}
                          className="text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/60 px-2.5 py-1 rounded-full transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Zap className="w-2.5 h-2.5 text-indigo-600" /> {sf}
                        </button>
                      ))}
                    </div>
                  )}

                  <span className="text-[9px] text-slate-400 block px-1">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center flex-shrink-0 text-xs font-bold border border-slate-800">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl rounded-tl-xs text-xs text-slate-500 flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Querying live database & computing calculations...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Prompts Toolbar */}
        <div className="px-6 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap uppercase flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-emerald-600" /> Quick Questions:
          </span>
          {SAMPLE_PROMPTS.slice(0, 5).map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(prompt)}
              className="text-[11px] font-semibold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg whitespace-nowrap transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center gap-3">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question (e.g. 'What is this month's profit?' or 'Which products need restocking?')..."
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500"
            disabled={loading}
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={loading || !inputText.trim()}
            className="p-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl shadow-md transition-all cursor-pointer flex-shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;
