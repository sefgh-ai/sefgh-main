"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import {
  addMessage,
  createMessage,
  updateMessage,
  deleteMessage,
  updateConversationTitle,
} from "@/lib/supabase/conversations";
import { saveSearchHistory } from "@/lib/supabase/search-history";
import { postChat } from "@/lib/ai/chat-request";
import { assistantResponse, EmptyAssistantReplyError } from "@/lib/ai/chat-response";
import { askScout, ScoutError } from "@/lib/ai/scout-request";
import { FIRST_STEP, pendingAfter } from "@/lib/chat/pending-answer";
import { withCheckedRepos } from "@/lib/parse-repos";

/**
 * The messages of the open chat, and sending, editing and deleting them.
 *
 * A message shows at once and is saved behind the scenes (R-299). Everything
 * here belongs to one chat: an answer that arrives after another chat was
 * opened is saved in its own and shows when that one is opened again.
 */
export function useChatMessages(
  user,
  currentConversation,
  refreshConversations
) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sendingIn, setSendingIn] = useState(null); // the chat being answered
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [regeneratingMessageId, setRegeneratingMessageId] = useState(null);
  // What Scout has found and written so far for the answer being made.
  const [pending, setPending] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const openId = useRef(currentConversation?.id ?? null); // whose messages are shown
  const latest = useRef(null); // { id, messages } of the last send, saved or not
  const asking = useRef(null); // the answer that `pending` is about
  const saves = useRef(Promise.resolve());
  // One question at a time (R-330). A second click can come before React has
  // drawn the first, so state alone does not stop it.
  const busy = useRef(false);

  const isSending = sendingIn !== null || savingEdit;

  const setAnswering = (id) => {
    busy.current = id !== null;
    setSendingIn(id);
  };

  // Each change writes the whole conversation, so they run one at a time.
  const save = (change) => {
    const done = saves.current.then(change);
    saves.current = done.catch(() => {});
    return done;
  };

  const changeIn = (id, change) => {
    if (openId.current === id) setMessages(change);
  };

  /** Shows a chat. What was sent in it a moment ago may not be in `list` yet. */
  const openMessages = useCallback((id, list) => {
    openId.current = id;
    const own = latest.current?.id === id ? latest.current.messages : [];
    setMessages([...list, ...own.filter((m) => !list.some((saved) => saved.id === m.id))]);
  }, []);

  /** A deleted chat's messages must not go along with the next one's. */
  const closeMessages = (id) => {
    if (openId.current === id) openMessages(null, []);
  };

  const showMessage = (id, message) => {
    const own = latest.current?.id === id ? latest.current.messages : [];
    latest.current = { id, messages: [...own, message] };
    changeIn(id, (prev) => [...prev, message]);
  };

  const hideMessage = (id, messageId) => {
    const without = (list) => list.filter((m) => m.id !== messageId);
    if (latest.current?.id === id) latest.current = { id, messages: without(latest.current.messages) };
    changeIn(id, without);
  };

  // Shows an answer, then saves it. One that cannot be saved stays, and says so.
  const showAnswer = async (id, answer) => {
    const message = createMessage("assistant", answer.content, {
      model: answer.model,
      tokens: answer.content.split(" ").length,
      metadata: answer.metadata,
    });
    showMessage(id, message);
    setAnswering(null);
    const store = () => addMessage(id, user.id, message);
    try {
      await save(() => store().catch(store));
    } catch (error) {
      console.error("Error saving answer:", error);
      const mark = (list) => list.map((m) => (m.id === message.id ? { ...m, unsaved: true } : m));
      if (latest.current?.id === id) latest.current = { id, messages: mark(latest.current.messages) };
      changeIn(id, mark);
      toast.error("This answer could not be saved", {
        description: "Copy it if you need it. It will be gone when the page is loaded again.",
      });
    }
  };

  // The answer to a conversation: from Scout, which searches GitHub, or from
  // plain chat where Scout's route is not switched on (SCOUT-001).
  const getAnswer = async (history) => {
    const mine = {};
    asking.current = mine;
    const progress = (next) => {
      if (asking.current === mine) setPending(next);
    };
    progress(FIRST_STEP);
    try {
      const scout = await askScout(history, (event) =>
        progress((now) => pendingAfter(now ?? FIRST_STEP, event))
      );
      if (scout) {
        return {
          content: assistantResponse({ response: scout.content }),
          model: scout.model || "scout",
          metadata: { narrow: scout.narrow, trail: scout.trail },
        };
      }
      progress(null);
      const aiResponse = await postChat({ messages: history });
      if (!aiResponse.ok) {
        throw new Error("Failed to get AI response");
      }
      // The model lists repositories from memory. Its facts are not shown or
      // saved; GitHub's are. The route does not say which model answered.
      const checked = await withCheckedRepos(assistantResponse(await aiResponse.json()));
      return { content: assistantResponse({ response: checked }), model: "unreported", metadata: {} };
    } finally {
      progress(null);
    }
  };

  // A sentence the server wrote for the reader, or the general one.
  const explains = (error) => error instanceof EmptyAssistantReplyError || error instanceof ScoutError;

  // Send message
  const handleSend = async (
    activeConversation,
    setCurrentConversation,
    setConversations,
    conversations,
    // A message that was offered rather than typed; the box keeps its text.
    offered = null
  ) => {
    if (!(offered ?? input).trim() || busy.current) return;

    const userMessageContent = (offered ?? input).trim();
    if (offered === null) setInput("");

    // Create conversation if none exists
    let conv = activeConversation;
    if (!conv) {
      toast.error("Please create or select a conversation first");
      setInput(userMessageContent);
      return;
    }

    const id = conv.id;
    const isFirstMessage = messages.length === 0;
    const userMsg = createMessage("user", userMessageContent, {
      tokens: userMessageContent.split(" ").length,
    });

    latest.current = null;
    showMessage(id, userMsg);
    setAnswering(id);

    // Saved while the answer is being made, not before it is asked for.
    const stored = save(() => addMessage(id, user.id, userMsg)).then(() => {
      // Save chat query to search history (async, non-blocking)
      saveSearchHistory(user.id, userMessageContent, "chat", {
        filters: { conversationId: id },
        resultsCount: 1,
      });
    });

    // Name the chat from its first message. The answer is asked for at
    // the same time, not after the name (bug register R-009); the name
    // and the messages are different columns of the conversation row.
    const naming = isFirstMessage
      ? (async () => {
          try {
            const titleResponse = await postChat({
              messages: [{ role: "user", content: userMessageContent }],
              action: "generate_title",
            });

            if (titleResponse.ok) {
              const { title } = await titleResponse.json();
              await updateConversationTitle(id, user.id, title);
              // Another chat may be open by now.
              setCurrentConversation((prev) => (prev?.id === id ? { ...prev, title } : prev));

              // Update in conversations list
              setConversations((prev) =>
                prev.map((c) => (c.id === id ? { ...c, title } : c))
              );
            }
          } catch (error) {
            console.error("Error generating title:", error);
          }
        })()
      : null;

    let answer;
    try {
      const chatHistory = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));
      [answer] = await Promise.all([getAnswer(chatHistory), stored]);
    } catch (error) {
      // R-236 (owner, 2026-12-05): a send that gets no answer is undone. The
      // saved user message is removed and its text goes back in the composer,
      // so a failure never leaves an unanswered message behind.
      console.error("Error sending message:", error);
      asking.current = null;
      setPending(null);
      hideMessage(id, userMsg.id);
      // Keep anything typed while the send was pending.
      setInput((prev) => (prev.trim() ? prev : userMessageContent));
      toast.error(explains(error) ? error.message : "Failed to send message", {
        description: "Your message is back in the box. Try sending it again.",
      });
      setAnswering(null);
      const wasSaved = await stored.then(() => true, () => false);
      if (wasSaved) {
        await save(() => deleteMessage(id, user.id, userMsg.id)).catch((deleteError) =>
          console.error("Error removing unanswered message:", deleteError)
        );
      }
      return;
    }

    await showAnswer(id, answer);
    // Reload conversations once the name is saved, so the list does not
    // bring back the old name.
    await naming;
    await refreshConversations();
  };

  // Copy message
  const handleCopyMessage = (content) => {
    navigator.clipboard.writeText(content);
    toast.success("Message copied!");
  };

  // Edit message. An edited question is asked again, so what followed it goes,
  // in the same write (R-299). Only messages this page showed are removed: one
  // from another tab stays.
  const handleEditMessage = async (messageId) => {
    const content = editContent.trim();
    if (!content || busy.current) return;

    const id = currentConversation.id;
    const index = messages.findIndex((msg) => msg.id === messageId);
    const asksAgain = messages[index]?.role === "user";
    const removed = asksAgain ? messages.slice(index + 1).map((msg) => msg.id) : [];
    const edit = (list) =>
      list
        .filter((msg) => !removed.includes(msg.id))
        .map((msg) => (msg.id === messageId ? { ...msg, content, edited: true } : msg));

    busy.current = true;
    setSavingEdit(true);
    try {
      await save(() => updateMessage(id, user.id, messageId, content, {}, removed));
    } catch (error) {
      // Nothing has changed: the editor stays open with the text.
      console.error("Error editing message:", error);
      toast.error("Failed to edit message");
      busy.current = false;
      return;
    } finally {
      setSavingEdit(false);
    }

    if (latest.current?.id === id) latest.current = { id, messages: edit(latest.current.messages) };
    changeIn(id, edit);
    // Another message may be in the editor by now; its text is left alone.
    setEditingMessageId((prev) => (prev === messageId ? null : prev));
    toast.success("Message updated!");
    setAnswering(asksAgain ? id : null);
    if (!asksAgain) return;

    try {
      const chatHistory = edit(messages).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      await showAnswer(id, await getAnswer(chatHistory));
    } catch (error) {
      console.error("Error getting AI response:", error);
      toast.error(explains(error) ? error.message : "Failed to get AI response");
      setAnswering(null);
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId) => {
    try {
      const { id } = currentConversation;
      await save(() => deleteMessage(id, user.id, messageId));
      hideMessage(id, messageId);
      toast.success("Message deleted");
    } catch (error) {
      toast.error("Failed to delete message");
    }
  };

  // Regenerate response
  const handleRegenerateResponse = async (messageId) => {
    setRegeneratingMessageId(messageId);
    const { id } = currentConversation;
    try {
      const messageIndex = messages.findIndex((msg) => msg.id === messageId);
      const chatHistory = messages.slice(0, messageIndex).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const answer = await getAnswer(chatHistory);
      const about = { narrow: undefined, trail: undefined, ...answer.metadata, model: answer.model };

      await save(() => updateMessage(id, user.id, messageId, answer.content, about));
      changeIn(id, (prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, ...about, content: answer.content } : msg
        )
      );

      toast.success("Response regenerated!");
    } catch (error) {
      console.error("Error regenerating:", error);
      toast.error(explains(error) ? error.message : "Failed to regenerate", explains(error) ? undefined : { description: error.message });
    } finally {
      setRegeneratingMessageId(null);
    }
  };

  // Start editing
  const startEditing = (message) => {
    setEditingMessageId(message.id);
    setEditContent(message.content);
  };

  return {
    messages,
    openMessages,
    closeMessages,
    input,
    setInput,
    isSending,
    answeringHere: sendingIn !== null && sendingIn === currentConversation?.id,
    pending,
    editingMessageId,
    setEditingMessageId,
    editContent,
    setEditContent,
    regeneratingMessageId,
    handleSend,
    handleCopyMessage,
    handleEditMessage,
    handleDeleteMessage,
    handleRegenerateResponse,
    startEditing,
  };
}
