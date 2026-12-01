import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { ChatMessage } from '../types/studio';

interface ParkChatBoxProps {
  visible: boolean;
  chatEnabled: boolean;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export function ParkChatBox({
  visible,
  chatEnabled,
  messages,
  onSendMessage,
}: ParkChatBoxProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, visible]);

  if (!visible || !chatEnabled) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <aside
      aria-label="Park Chat"
      className="pointer-events-auto fixed top-14 left-2.5 z-20 w-[min(272px,78vw)] bg-[#141322]/90 border border-[#2d2b44] rounded-xl shadow-lg text-slate-100 overflow-hidden"
    >
      <div
        ref={listRef}
        className="max-h-32 overflow-y-auto px-2.5 py-2 space-y-1 text-[11px] leading-snug"
      >
        {messages.map((msg) => (
          <div key={msg.id} className="break-words">
            {msg.isSystem ? (
              <>
                <span className="font-bold text-sky-400">System </span>
                <span className="text-slate-300">{msg.text}</span>
              </>
            ) : (
              <>
                {msg.badge && (
                  <span className="inline-block mr-1 px-1 py-0.2 text-[9px] font-semibold rounded bg-pink-500/25 text-pink-300">
                    {msg.badge}
                  </span>
                )}
                <span className="font-bold text-pink-300">{msg.sender}: </span>
                <span className="text-slate-100">{msg.text}</span>
              </>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={submit}
        className="flex items-center gap-1.5 px-2 py-1.5 border-t border-[#26243d] bg-[#100f1c]/95"
      >
        <input
          type="text"
          maxLength={140}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 min-w-0 bg-transparent text-[11px] text-white placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="w-6 h-6 rounded-md bg-pink-500/90 hover:bg-pink-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Send className="w-3 h-3" />
        </button>
      </form>
    </aside>
  );
}
