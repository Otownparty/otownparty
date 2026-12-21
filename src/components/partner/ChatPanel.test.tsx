import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi, describe, it, expect, beforeEach } from "vitest";
import ChatPanel from "./ChatPanel";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), query: vi.fn(), error: vi.fn(), report: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ order: mocks.query }) }), insert: mocks.insert }),
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(), functions: { invoke: () => Promise.resolve({}) },
} }));
vi.mock("@/components/ui/sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("./ReportDialog", () => ({ default: (props: any) => { mocks.report(props); return <div>Report form</div>; } }));

const match = { id: "chat-1", user_a: "me", user_b: "them", created_at: "2026-12-21", chat_expires_at: null,
  other: { user_id: "them", display_name: "Test Raver", age: null, photo_urls: [] }, lastMessage: null, unread: 0 };
const props = { match, currentUserId: "me", minimized: false, unread: 0,
  onRead: vi.fn(), onMinimize: vi.fn(), onRestore: vi.fn(), onClose: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  mocks.query.mockResolvedValue({ data: [], error: null });
});

describe("RaveMeet chat", () => {
  it("opens the connected profile without crashing and supplies the reporter identity", async () => {
    render(<MemoryRouter><ChatPanel {...props} /></MemoryRouter>);
    await screen.findByText(/You and Test Raver connected/);
    fireEvent.click(screen.getByRole("button", { name: "View Test Raver's profile" }));
    expect(screen.getByRole("button", { name: "Close profile" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close profile" }));
    fireEvent.click(screen.getByRole("button", { name: /^Report$/ }));
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ reportedUserId: "them", currentUserId: "me" }));
  });

  it("keeps a failed message in the composer so it can be retried", async () => {
    mocks.insert.mockReturnValue({ select: () => ({ single: () => Promise.resolve({ error: new Error("offline"), data: null }) }) });
    render(<MemoryRouter><ChatPanel {...props} /></MemoryRouter>);
    await screen.findByText(/You and Test Raver connected/);
    fireEvent.change(screen.getByRole("textbox", { name: /^Message$/ }), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: /^Message$/ })).toHaveValue("Hello");
  });
});