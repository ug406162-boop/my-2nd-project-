'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  User as UserIcon,
  Copy,
  Check,
  Minimize2,
  Maximize2,
  Loader2,
} from 'lucide-react';
import { sendChatMessage } from '../services/ai-service';
import { CandidateProfile, Job } from '../types';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedPrompts?: string[];
}

export interface CareerBotChatProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
  candidateProfile?: CandidateProfile | null;
  activeJob?: Job | null;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
}

export const CareerBotChat: React.FC<CareerBotChatProps> = ({
  isOpen,
  onClose,
  userRole,
  candidateProfile,
  activeJob,
  externalPrompt,
  onClearExternalPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'init-1',
      role: 'assistant',
      content: `Career Assistant initialized. How may I assist your ${userRole === 'candidate' ? 'career positioning or application' : 'candidate screening'} today?`,
      timestamp: 'Just now',
      suggestedPrompts: [
        'How can I improve my CV for Software Engineer roles?',
        'Write a cover letter for the active job',
        'Find me top candidates with React and Node.js skills',
        'What interview questions should I prepare for?',
      ],
    },
  ]);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized]);

  useEffect(() => {
    if (externalPrompt) {
      handleSendMessage(externalPrompt);
      if (onClearExternalPrompt) onClearExternalPrompt();
    }
  }, [externalPrompt]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const history = messages.slice(-5).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await sendChatMessage({
        message: query,
        history,
        userRole,
        candidateProfile,
      });

      const botMsg: ChatMessageItem = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedPrompts: [
          'Can you elaborate on that?',
          'How does this affect my ATS score?',
        ],
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessageItem = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: `Error connecting to assistant service: ${err?.message || 'Network error'}.`,
        timestamp: 'Just now',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    if (typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-x-2.5 sm:inset-x-auto sm:right-5 bottom-2.5 sm:bottom-5 z-50 transition-all duration-200 ${
        isMinimized
          ? 'w-[calc(100vw-20px)] sm:w-72 h-12'
          : 'w-[calc(100vw-20px)] sm:w-[420px] max-w-[calc(100vw-20px)] sm:max-w-none h-[490px] sm:h-[540px] max-h-[88vh]'
      } flex flex-col bg-[#F6F2E9] rounded-xs shadow-xl border border-[#E8E0D2] overflow-hidden text-[#292929]`}
    >
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 bg-[#243247] text-white flex items-center justify-between shrink-0 border-b border-[#B59A63]/40">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-2xs bg-[#192434] border border-[#B59A63]/30 flex items-center justify-center text-white font-serif text-[10px] font-bold">
            J/C
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-xs leading-none">
              <span>Career Assistant</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#B59A63]" />
            </div>
            <span className="text-[10px] text-[#E8E0D2] font-normal">
              {userRole === 'candidate' ? 'Candidate Advisory Console' : 'Talent Screening Console'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[#E8E0D2]">
          <button
            type="button"
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 hover:text-white rounded-2xs transition-colors cursor-pointer"
            title={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:text-white rounded-2xs transition-colors cursor-pointer"
            title="Close Assistant"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Messages Area */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-[#F6F2E9] text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-5 h-5 rounded-2xs bg-[#243247] text-white flex items-center justify-center shrink-0 mt-0.5 text-[9px] font-serif font-bold border border-[#B59A63]/30">
                    J/C
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xs p-3 space-y-1.5 ${
                    msg.role === 'user'
                      ? 'bg-[#243247] text-white shadow-2xs border border-[#243247]'
                      : 'bg-white text-[#292929] border border-[#E8E0D2] shadow-2xs'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </div>

                  <div className={`flex items-center justify-between pt-1 border-t text-[10px] ${
                    msg.role === 'user' ? 'border-white/20 text-[#E8E0D2]' : 'border-[#E8E0D2] text-[#5E5B54]'
                  }`}>
                    <span className="font-mono">{msg.timestamp}</span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.content, msg.id)}
                        className="hover:text-[#243247] flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-2.5 h-2.5 text-[#783B46]" />
                            <span className="text-[#783B46]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-2.5 h-2.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Suggested Queries */}
                  {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                    <div className="pt-2 flex flex-col gap-1 border-t border-[#E8E0D2]">
                      <span className="text-[9px] font-semibold text-[#5E5B54] uppercase tracking-wider">
                        Suggested Queries:
                      </span>
                      {msg.suggestedPrompts.map((prompt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSendMessage(prompt)}
                          className="text-left px-2 py-0.5 rounded-2xs bg-[#E8E0D2] hover:bg-[#DFD6C6] text-[#292929] text-[11px] font-normal transition-colors border border-[#E8E0D2] cursor-pointer"
                        >
                          › {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-5 h-5 rounded-2xs bg-[#783B46] flex items-center justify-center text-white shrink-0 mt-0.5">
                    <UserIcon className="w-3 h-3" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 text-[#5E5B54] text-xs bg-white p-2.5 rounded-xs border border-[#E8E0D2] max-w-xs shadow-2xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#243247]" />
                <span>Processing request...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-2.5 bg-white border-t border-[#E8E0D2] shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type query or request (e.g. CV improvements, cover letter)..."
                className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="p-1.5 bg-[#243247] hover:bg-[#192434] disabled:opacity-40 text-white rounded-xs transition-colors cursor-pointer border border-[#243247]"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};

export default CareerBotChat;
