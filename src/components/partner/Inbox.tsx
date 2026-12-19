import { useState } from "react";
import { Loader2, Search, SquarePen } from "lucide-react";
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
  if (!last) return "Say hi";
  const body = last.content?.trim() ? last.content : "Voice message";
  return `${last.sender_id === currentUserId ? "You: " : ""}${body}`;
};

const Inbox = ({
  title,
  matches,
  loading,
  currentUserId,
  onOpen,
  suggestions,
  addedIds,
  onAdd,
  onOpenProfile,
  onCompose,
}: {
  title: string;
  matches: InboxMatch[];
  loading: boolean;
  currentUserId: string;
  onOpen: (m: InboxMatch) => void;
  suggestions: Raver[];
  addedIds: Set<string>;
  onAdd: (userId: string) => void;
  onOpenProfile: (userId: string) => void;
  onCompose: () => void;
}) => {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const sorted = matches.filter((m) => !q || m.other?.display_name?.toLowerCase().includes(q));

  return (
    <div className="text-white">
      <div className="h-12 px-4 flex items-center justify-center relative">
        <h1 className="text-base font-bold">{title}</h1>
        <button onClick={onCompose} aria-label="Find people" className="absolute right-4 p-1">
          <SquarePen size={24} strokeWidth={1.75} />
        </button>
      </div>

      <div className="px-4 pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a8a8a8]" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-9 pl-9 pr-3 rounded-full bg-[#262626] text-sm placeholder:text-[#a8a8a8] outline-none"
          />
        </div>
      </div>

      <div className="px-4 pb-2">
        <h2 className="text-base font-bold">Messages</h2>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="animate-spin text-[#a8a8a8]" size={24} />
        </div>
      ) : sorted.length === 0 ? (
        <p className="px-4 py-3 text-sm text-[#a8a8a8] leading-snug">
          {q
            ? "No chats found."
            : "Chats will appear here after you add each other. When someone you added adds you back, you can message them."}
        </p>
      ) : (
        <div>
          {sorted.map((m) => {
            const unread = m.unread > 0;
            return (
              <button
                key={m.id}
                onClick={() => onOpen(m)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/5"
              >
                <RaverAvatar src={m.other?.photo_urls?.[0]} name={m.other?.display_name} size={56} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm truncate ${unread ? "font-semibold" : ""}`}>
                    {m.other?.display_name ?? "Raver"}
                  </p>
                  <p className={`text-sm truncate ${unread ? "text-white font-semibold" : "text-[#a8a8a8]"}`}>
                    {preview(m, currentUserId)}
                    <span className="font-normal text-[#a8a8a8]">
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

      {!q && suggestions.length > 0 && (
        <div className="pt-6">
          <h2 className="px-4 pb-1 text-base font-bold">Suggestions</h2>
          {suggestions.map((r) => (
            <div key={r.user_id} className="flex items-center gap-3 px-4 py-2.5">
              <button
                onClick={() => onOpenProfile(r.user_id)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
              >
                <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={56} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{r.display_name}</p>
                  <p className="text-sm text-[#a8a8a8] truncate">
                    {addedIds.has(r.user_id) ? "Added" : "Add to start a chat"}
                  </p>
                </div>
              </button>
              {!addedIds.has(r.user_id) && (
                <button
                  onClick={() => onAdd(r.user_id)}
                  className="text-sm font-semibold text-white bg-[#0095f6] hover:bg-[#1877f2] rounded-lg px-4 h-8"
                >
                  Add
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Inbox;
