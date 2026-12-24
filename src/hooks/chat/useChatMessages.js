"use client";

import { useState } from "react";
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

export function useChatMessages(
  user,
  currentConversation,
  refreshConversations
) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [regeneratingMessageId, setRegeneratingMessageId] = useState(null);
  // What Scout has found and written so far for the answer being made.
  const [pending, setPending] = useState(null);

  // The answer to a conversation: from Scout, which searches GitHub, or from
  // plain chat where Scout's route is not switched on (SCOUT-001).
  const getAnswer = async (history) => {
    setPending(FIRST_STEP);
    try {
      const scout = await askScout(history, (event) =>
        setPending((now) => pendingAfter(now ?? FIRST_STEP, event))
      );
      if (scout) {
        return {
          content: assistantResponse({ response: scout.content }),
          model: scout.model || "scout",
          metadata: { narrow: scout.narrow, trail: scout.trail },
        };
      }
      setPending(null);
      const aiResponse = await postChat({ messages: history });
      if (!aiResponse.ok) {
        throw new Error("Failed to get AI response");
      }
      // The model lists repositories from memory. Its facts are not shown or
      // saved; GitHub's are. The route does not say which model answered.
      const checked = await withCheckedRepos(assistantResponse(await aiResponse.json()));
      return { content: assistantResponse({ response: checked }), model: "unreported", metadata: {} };
    } finally {
      setPending(null);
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
    if (!(offered ?? input).trim() || isSending) return;

    const userMessageContent = (offered ?? input).trim();
    if (offered === null) setInput("");

    // Create conversation if none exists
    let conv = activeConversation;
    if (!conv) {
      toast.error("Please create or select a conversation first");
      setInput(userMessageContent);
      return;
    }

    const isFirstMessage = messages.length === 0;
    setIsSending(true);

    // R-236 (owner, 2026-12-05): a send that gets no answer is undone. The
    // saved user message is removed and its text goes back in the composer,
    // so a failure never leaves an unanswered message behind.
    let userMsg = null;
    let userSaved = false;
    let answered = false;

    try {
      // Add user message
      userMsg = createMessage("user", userMessageContent, {
        tokens: userMessageContent.split(" ").length,
      });

      await addMessage(conv.id, user.id, userMsg);
      userSaved = true;
      setMessages((prev) => [...prev, userMsg]);

      // Save chat query to search history (async, non-blocking)
      saveSearchHistory(user.id, userMessageContent, "chat", {
        filters: { conversationId: conv.id },
        resultsCount: 1,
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
                await updateConversationTitle(conv.id, user.id, title);
                setCurrentConversation((prev) => ({ ...prev, title }));

                // Update in conversations list
                setConversations((prev) =>
                  prev.map((c) => (c.id === conv.id ? { ...c, title } : c))
                );
              }
            } catch (error) {
              console.error("Error generating title:", error);
            }
          })()
        : null;

      // Get AI response
      const chatHistory = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const answer = await getAnswer(chatHistory);

      const aiMsg = createMessage("assistant", answer.content, {
        model: answer.model,
        tokens: answer.content.split(" ").length,
        metadata: answer.metadata,
      });

      await addMessage(conv.id, user.id, aiMsg);
      answered = true;
      setMessages((prev) => [...prev, aiMsg]);
      setIsSending(false);

      // Reload conversations once the name is saved, so the list does not
      // bring back the old name.
      await naming;
      await refreshConversations();
    } catch (error) {
      console.error("Error sending message:", error);
      if (!answered) {
        if (userSaved) {
          setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
          try {
            await deleteMessage(conv.id, user.id, userMsg.id);
          } catch (deleteError) {
            console.error("Error removing unanswered message:", deleteError);
          }
        }
        // Keep anything typed while the send was pending.
        setInput((prev) => (prev.trim() ? prev : userMessageContent));
      }
      toast.error(explains(error) ? error.message : "Failed to send message", {
        description: answered ? error.message : "Your message is back in the box. Try sending it again.",
      });
      setIsSending(false);
    }
  };

  // Copy message
  const handleCopyMessage = (content) => {
    navigator.clipboard.writeText(content);
    toast.success("Message copied!");
  };

  // Edit message
  const handleEditMessage = async (messageId) => {
    if (!editContent.trim()) return;

    try {
      await updateMessage(
        currentConversation.id,
        user.id,
        messageId,
        editContent.trim()
      );

      const updatedMessages = messages.map((msg) =>
        msg.id === messageId
          ? { ...msg, content: editContent.trim(), edited: true }
          : msg
      );
      setMessages(updatedMessages);

      setEditingMessageId(null);
      setEditContent("");
      toast.success("Message updated!");

      const editedMessageIndex = messages.findIndex(
        (msg) => msg.id === messageId
      );

      if (messages[editedMessageIndex]?.role === "user") {
        const messagesUpToEdit = updatedMessages.slice(
          0,
          editedMessageIndex + 1
        );

        const messagesToDelete = messages.slice(editedMessageIndex + 1);
        for (const msg of messagesToDelete) {
          try {
            await deleteMessage(currentConversation.id, user.id, msg.id);
          } catch (error) {
            console.error("Error deleting message:", error);
          }
        }

        setMessages(messagesUpToEdit);
        setIsSending(true);

        try {
          const chatHistory = messagesUpToEdit.map((m) => ({
            role: m.role,
            content: m.content,
          }));

          const answer = await getAnswer(chatHistory);

          const aiMsg = createMessage("assistant", answer.content, {
            model: answer.model,
            tokens: answer.content.split(" ").length,
            metadata: answer.metadata,
          });

          await addMessage(currentConversation.id, user.id, aiMsg);
          setMessages((prev) => [...prev, aiMsg]);
        } catch (error) {
          console.error("Error getting AI response:", error);
          toast.error(explains(error) ? error.message : "Failed to get AI response");
        } finally {
          setIsSending(false);
        }
      }
    } catch (error) {
      console.error("Error editing message:", error);
      toast.error("Failed to edit message");
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId) => {
    try {
      await deleteMessage(currentConversation.id, user.id, messageId);
      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
      toast.success("Message deleted");
    } catch (error) {
      toast.error("Failed to delete message");
    }
  };

  // Regenerate response
  const handleRegenerateResponse = async (messageId) => {
    setRegeneratingMessageId(messageId);
    try {
      const messageIndex = messages.findIndex((msg) => msg.id === messageId);
      const chatHistory = messages.slice(0, messageIndex).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const answer = await getAnswer(chatHistory);
      const about = { narrow: undefined, trail: undefined, ...answer.metadata, model: answer.model };

      await updateMessage(currentConversation.id, user.id, messageId, answer.content, about);
      setMessages((prev) =>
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
    setMessages,
    input,
    setInput,
    isSending,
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
