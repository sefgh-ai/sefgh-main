"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ListIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStoredChoice } from "@/hooks/home/useStoredChoice";
import { useChatConversations } from "@/hooks/chat/useChatConversations";
import { useChatMessages } from "@/hooks/chat/useChatMessages";
import { useVoiceInput } from "@/hooks/chat/useVoiceInput";
import { getUserProfile } from "@/lib/supabase/profiles";
import { conversationTitle, CHAT_MODELS } from "@/lib/chat/chat-view";
import ShareDialog from "@/components/ShareDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { GitHubSearchDialog } from "@/components/chat/GitHubSearchDialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import ChatSidebar from "./ChatSidebar";
import ChatMessages, { ChatWelcome } from "./ChatMessages";
import ChatComposer from "./ChatComposer";
import ChatPanel from "./ChatPanel";
import home from "@/components/home/home.module.css";

/**
 * AI Chat (/chat, CHAT-001) on the owner's picks: the desktop-app sidebar
 * (C1), the new-chat screen (W1), document-style messages (M2) with the
 * ranked repo table (R2), the input box with + and the model picker (I2),
 * and the canvas beside the chat with its motion (S1). Conversations,
 * messages, sharing and voice are the old page's hooks, unchanged.
 */
export default function ChatView({ fontClassName = "" }) {
  const { user, signOut } = useAuth();
  const { isReady } = useAuthGuard();
  const router = useRouter();
  const isMobile = useIsMobile();

  const [storedSidebar, setStoredSidebar] = useStoredChoice("sefgh.chatSidebar");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [model, setModel] = useState(CHAT_MODELS[0]);
  const [userProfile, setUserProfile] = useState(null);

  // The canvas panel. Its content stays while it slides closed.
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState("code");
  const [code, setCode] = useState(null);
  const [codeKey, setCodeKey] = useState(0);
  const [language, setLanguage] = useState("javascript");
  const [repo, setRepo] = useState(null);

  const [githubOpen, setGithubOpen] = useState(false);
  const [githubQuery, setGithubQuery] = useState("");
  const [githubResults, setGithubResults] = useState([]);
  const [githubSearching, setGithubSearching] = useState(false);

  const conversationsApi = useChatConversations(user);
  const { conversations, setConversations, currentConversation, setCurrentConversation, loading, handleNewChat, loadConversation, handleDelete, handlePin, handleClearAll, refreshConversations } = conversationsApi;
  const chat = useChatMessages(user, currentConversation, refreshConversations);
  const { isRecording, handleVoiceInput } = useVoiceInput();

  // SHARED-001 (R-257): /chat?c=<id> opens that conversation once, so
  // "Continue in Scout" on a shared chat lands on the copy it just made.
  const { setMessages } = chat;
  const openedFromLink = useRef(false);
  useEffect(() => {
    if (!user?.id || openedFromLink.current) return;
    const id = new URLSearchParams(window.location.search).get("c");
    if (!id) return;
    openedFromLink.current = true;
    router.replace("/chat");
    loadConversation(id).then((conv) => {
      if (conv) setMessages(conv.messages || []);
    });
  }, [user?.id, loadConversation, router, setMessages]);

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.id)
      .then(setUserProfile)
      .catch(() => {});
  }, [user]);

  // The sidebar is open unless the user closed it; it steps aside while the
  // canvas is open, as in the desktop app.
  const sidebarExpanded = storedSidebar !== "closed" && !panelOpen;

  const openCode = (text, lang) => {
    setCode(text ?? "");
    setLanguage(lang || "javascript");
    setCodeKey((k) => k + 1);
    setPanelTab("code");
    setPanelOpen(true);
  };
  const openRepo = (r) => {
    setRepo(r);
    setPanelTab("repo");
    setPanelOpen(true);
  };
  const toggleCanvas = () => {
    if (panelOpen) setPanelOpen(false);
    else openCode(code ?? "", language);
  };

  const send = async () => {
    let conv = currentConversation;
    if (!conv) {
      conv = await handleNewChat(model);
      if (!conv) return;
      chat.setMessages([]);
    }
    chat.handleSend(model, conv, setCurrentConversation, setConversations, conversations);
  };

  const newChat = () => {
    setCurrentConversation(null);
    chat.setMessages([]);
    chat.setInput("");
    setDrawerOpen(false);
  };

  const openConversation = async (id) => {
    const conv = await loadConversation(id);
    if (conv) chat.setMessages(conv.messages || []);
    setDrawerOpen(false);
  };

  const signOutNow = async () => {
    try {
      await signOut();
      toast.success("Signed out");
      router.push("/");
    } catch (error) {
      toast.error("Sign out failed", { description: error.message });
    }
  };

  const githubSearch = async () => {
    if (!githubQuery.trim()) {
      toast.error("Please enter a search query");
      return;
    }
    setGithubSearching(true);
    try {
      const response = await fetch(`/api/github/search?${new URLSearchParams({ q: githubQuery, per_page: "12" })}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed");
      setGithubResults(data.items || []);
      if (!data.items?.length) toast.info("No repositories found");
    } catch {
      toast.error("Failed to search repositories");
    } finally {
      setGithubSearching(false);
    }
  };

  const voice = () => handleVoiceInput((t) => chat.setInput((prev) => `${prev} ${t}`.trimStart()));

  const composer = (
    <ChatComposer
      value={chat.input}
      onChange={chat.setInput}
      onSend={send}
      sending={chat.isSending}
      placeholder={currentConversation ? "Reply to Scout…" : "Ask Scout about a project you need…"}
      model={model}
      onModel={(m) => {
        setModel(m);
        toast.success(`Model changed to ${m}`);
      }}
      canvasOpen={panelOpen}
      onToggleCanvas={toggleCanvas}
      onGithubSearch={() => setGithubOpen(true)}
      recording={isRecording}
      onVoice={voice}
      autoFocus={!isMobile}
    />
  );

  const sidebarProps = {
    conversations,
    currentId: currentConversation?.id,
    onNew: newChat,
    onOpen: openConversation,
    onPin: handlePin,
    onDelete: handleDelete,
    onClearAll: () => setClearOpen(true),
    user,
    userProfile,
    onSignOut: signOutNow,
  };

  const empty = !currentConversation || chat.messages.length === 0;

  return (
    <div className={`dark flex h-dvh overflow-hidden ${home.root} ${fontClassName}`}>
      {!isMobile && (
        <ChatSidebar {...sidebarProps} expanded={sidebarExpanded} onToggle={() => setStoredSidebar(sidebarExpanded ? "closed" : "open")} />
      )}
      {isMobile && (
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent side="left" className={`dark w-[284px] border-[var(--l-line)] bg-[var(--l-bg)] p-0 ${home.root}`}>
            <SheetTitle className="sr-only">Chats</SheetTitle>
            <ChatSidebar {...sidebarProps} expanded mobile />
          </SheetContent>
        </Sheet>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--l-line)] px-4">
          {isMobile && (
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open chats" className={`grid h-9 w-9 place-items-center rounded-[var(--l-radius-sm)] text-[var(--l-muted)] ${home.focusRing}`}>
              <ListIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <h1 className="min-w-0 truncate text-sm font-semibold">{currentConversation ? conversationTitle(currentConversation) : "New chat"}</h1>
          {currentConversation && chat.messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className={`ml-auto inline-flex h-8 items-center gap-1.5 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-3 text-[13px] hover:border-[var(--l-muted)] ${home.focusRing}`}
              >
                <ShareNetworkIcon className="h-4 w-4" aria-hidden="true" /> Share
              </button>
              <ShareDialog open={shareOpen} onOpenChange={setShareOpen} conversation={currentConversation} snapshot={chat.messages} onAfterShare={() => {}} />
            </>
          )}
        </header>

        {!isReady || loading ? (
          <div className="mx-auto w-full max-w-[760px] px-4 pt-16" aria-busy="true">
            <div className={`${home.card} h-40 animate-pulse`} />
          </div>
        ) : empty ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ChatWelcome composer={composer} onStarter={(s) => chat.setInput(s)} />
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-8 sm:px-8">
              <div className="mx-auto w-full max-w-[760px]">
                <ChatMessages
                  messages={chat.messages}
                  isSending={chat.isSending}
                  user={user}
                  userProfile={userProfile}
                  editingMessageId={chat.editingMessageId}
                  editContent={chat.editContent}
                  setEditContent={chat.setEditContent}
                  setEditingMessageId={chat.setEditingMessageId}
                  regeneratingMessageId={chat.regeneratingMessageId}
                  onCopy={chat.handleCopyMessage}
                  onEdit={chat.handleEditMessage}
                  onDelete={chat.handleDeleteMessage}
                  onRegenerate={chat.handleRegenerateResponse}
                  onStartEdit={chat.startEditing}
                  onOpenInCanvas={openCode}
                  onOpenRepo={openRepo}
                />
              </div>
            </div>
            <div className="shrink-0 px-4 pb-4 pt-2 sm:px-8">
              <div className="mx-auto w-full max-w-[760px]">
                {composer}
                <p className={`mt-2 text-center text-[11px] text-[var(--l-muted)] ${home.mono}`}>Scout can be wrong. Check a repository before you depend on it.</p>
              </div>
            </div>
          </>
        )}
      </main>

      <ChatPanel
        open={panelOpen}
        tab={panelTab}
        onTab={setPanelTab}
        code={code}
        codeKey={codeKey}
        language={language}
        onCodeChange={setCode}
        repo={repo}
        onClose={() => setPanelOpen(false)}
        onCloseRepo={() => {
          setRepo(null);
          setPanelTab("code");
        }}
      />

      <GitHubSearchDialog
        open={githubOpen}
        onOpenChange={setGithubOpen}
        githubSearchQuery={githubQuery}
        setGithubSearchQuery={setGithubQuery}
        searchingGithub={githubSearching}
        githubSearchResults={githubResults}
        handleGithubSearch={githubSearch}
        handleSelectRepo={(r) => {
          setGithubOpen(false);
          openRepo(r);
        }}
      />
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear all chats?"
        description="This permanently deletes all your conversations. It can't be undone."
        onConfirm={async () => {
          if (await handleClearAll()) chat.setMessages([]);
          setClearOpen(false);
        }}
        confirmText="Clear all"
        variant="destructive"
      />
    </div>
  );
}
