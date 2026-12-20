import { useState } from "react";
import { Loader2, Search, SquarePen, MessageSquare } from "lucide-react";
import type { InboxMatch } from "@/hooks/usePartnerInbox";
import type { Raver } from "@/hooks/useRavers";
import RaverAvatar from "./RaverAvatar";

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

const preview = (m: InboxMatch, currentUserId: string) => {
  const last = m.lastMessage;
  if (!last) return "Say hi 👋";
  const body = last.content?.trim() ? last.content : "Voice message 🎤";
  return `${last.sender_id === currentUserId ? "You: " : ""}${body}`;
};

interface InboxProps {
  title?: string;
  matches?: InboxMatch[];
  loading?: boolean;
  currentUserId?: string;
  onOpen?: (m: InboxMatch) => void;
  onOpenMatch?: (m: InboxMatch) => void;
  suggestions?: Raver[];
  addedIds?: Set<string>;
  onAdd?: (userId: string) => void;
  onOpenProfile?: (userId: string) => void;
  onCompose?: () => void;
  onUnmatch?: () => void;
  reloadMatches?: () => void;
}

const Inbox = ({
  title = "Messages",
  matches = [],
  loading = false,
  currentUserId = "",
  onOpen,
  onOpenMatch,
  suggestions = [],
  addedIds = new Set(),
  onAdd,
  onOpenProfile,
  onCompose,
}: InboxProps) => {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const handleOpen = onOpen || onOpenMatch || (() => {});
  const safeMatches = matches || [];
  const safeSuggestions = suggestions || [];
  const safeAdded = addedIds || new Set();

  const sorted = safeMatches.filter((m) => !q || m.other?.display_name?.toLowerCase().includes(q));

  return (
    <div className="text-white max-w-lg mx-auto">
      {/* Header */}
      <div className="h-12 px-2 flex items-center justify-between border-b border-white/10 mb-3">
        <h1 className="text-base font-bold text-white flex items-center gap-2">
          <MessageSquare size={18} className="text-primary" />
          {title}
        </h1>
        {onCompose && (
          <button onClick={onCompose} aria-label="Find people" className="p-1.5 text-white/80 hover:text-white">
            <SquarePen size={20} />
          </button>
        )}
      </div>

      {/* Search */}
      <div className="pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a8a8a8]" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#1e1e1e] border border-white/10 text-sm placeholder:text-[#a8a8a8] outline-none text-white focus:border-primary/50"
          />
        </div>
      </div>

      {/* Messages list */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="animate-spin text-primary" size={26} />
        </div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-10 px-4 bg-[#121212] rounded-2xl border border-white/10 space-y-2">
          <p className="text-sm font-semibold text-white">No active chats yet</p>
          <p className="text-xs text-[#a8a8a8] leading-relaxed max-w-xs mx-auto">
            {q
              ? "No conversations match your search."
              : "When you and another raver both tap 'Add', you unlock a permanent chat here."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/5 bg-[#121212] rounded-2xl border border-white/10 overflow-hidden">
          {sorted.map((m) => {
            const unread = (m.unread || 0) > 0;
            return (
              <button
                key={m.id}
                onClick={() => handleOpen(m)}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-white/5 transition-colors"
              >
                <RaverAvatar src={m.other?.photo_urls?.[0]} name={m.other?.display_name} size={48} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm truncate ${unread ? "font-bold text-white" : "font-semibold text-white/90"}`}>
                    {m.other?.display_name ?? "Raver"}
                  </p>
                  <p className={`text-xs truncate ${unread ? "text-primary font-semibold" : "text-[#a8a8a8]"}`}>
                    {preview(m, currentUserId)}
                    <span className="font-normal text-[#737373]">
                      {" · "}
                      {timeAgo(m.lastMessage?.created_at ?? m.created_at)}
                    </span>
                  </p>
                </div>
                {unread && <span className="w-2.5 h-2.5 rounded-full bg-[#0095f6] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Suggested Ravers */}
      {!q && safeSuggestions.length > 0 && (
        <div className="pt-6">
          <h2 className="px-1 pb-2 text-xs font-bold uppercase tracking-wider text-[#a8a8a8]">Suggested to Add</h2>
          <div className="space-y-1.5 bg-[#121212] rounded-2xl border border-white/10 p-2">
            {safeSuggestions.slice(0, 6).map((r) => (
              <div key={r.user_id} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/5">
                <button
                  onClick={() => onOpenProfile?.(r.user_id)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left"
                >
                  <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={42} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{r.display_name}</p>
                    <p className="text-xs text-[#a8a8a8] truncate">
                      {safeAdded.has(r.user_id) ? "Added" : "Mutual connection waiting"}
                    </p>
                  </div>
                </button>
                {!safeAdded.has(r.user_id) && onAdd && (
                  <button
                    onClick={() => onAdd(r.user_id)}
                    className="text-xs font-semibold text-white bg-[#0095f6] hover:bg-[#1877f2] rounded-lg px-3.5 h-7 transition-colors"
                  >
                    Add
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Inbox;
