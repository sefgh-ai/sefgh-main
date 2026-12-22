"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  XIcon,
  CheckIcon,
  PlusIcon,
  DotsSixVerticalIcon,
  CircleNotchIcon,
  CheckCircleIcon,
  FunnelIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useCategories } from "@/hooks/home/useCategories";
import { useAuth } from "@/contexts/AuthContext";

// Emoji picker for new categories
const EMOJI_OPTIONS = [
  "🏷️",
  "🎯",
  "🚀",
  "⭐",
  "💡",
  "🔥",
  "✨",
  "🎨",
  "🔧",
  "📱",
  "💻",
  "🌟",
  "🎪",
  "🎭",
  "🎬",
];

export function PreferencesDialog({ open, onOpenChange, onSave }) {
  const { user } = useAuth();
  const { categories, loading, addCategory, refreshCategories } =
    useCategories();
  const [selectedTags, setSelectedTags] = useState([]);
  const [filterMode, setFilterMode] = useState("OR"); // OR or AND
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryIcon, setNewCategoryIcon] = useState("🏷️");
  const [newCategoryType, setNewCategoryType] = useState("custom");
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    // Load saved preferences from localStorage
    if (open) {
      const saved = localStorage.getItem("projectPreferences");
      if (saved) {
        const { tags, mode } = JSON.parse(saved);
        // Batch updates in a microtask to avoid React lint warning
        queueMicrotask(() => {
          setSelectedTags(tags || []);
          setFilterMode(mode || "OR");
        });
      }
    }
  }, [open]);

  // Group categories by type
  const groupedCategories = categories.reduce((acc, cat) => {
    const type = cat.type.charAt(0).toUpperCase() + cat.type.slice(1);
    if (!acc[type]) acc[type] = [];
    acc[type].push(cat);
    return acc;
  }, {});

  const handleTagClick = (tag) => {
    if (selectedTags.find((t) => t.name === tag.name)) {
      // Remove tag
      setSelectedTags(selectedTags.filter((t) => t.name !== tag.name));
    } else {
      // Add tag
      if (selectedTags.length >= 20) {
        toast.error("Maximum 20 tags allowed");
        return;
      }
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleAddCategory = async () => {
    if (!user) {
      toast.error("Please login to add custom categories");
      return;
    }

    if (!newCategoryName.trim()) {
      toast.error("Category name is required");
      return;
    }

    if (
      categories.find(
        (cat) => cat.name.toLowerCase() === newCategoryName.trim().toLowerCase()
      )
    ) {
      toast.error("Category already exists");
      return;
    }

    setIsAdding(true);
    const result = await addCategory(
      newCategoryName.trim(),
      newCategoryIcon,
      newCategoryType,
      `Custom category created by user`
    );

    setIsAdding(false);

    if (result.success) {
      toast.success("Category added successfully!");
      setNewCategoryName("");
      setNewCategoryIcon("🏷️");
      setNewCategoryType("custom");
      setShowAddCategory(false);
      refreshCategories();
    } else {
      toast.error(`Failed to add category: ${result.error}`);
    }
  };

  const handleRemoveTag = (tagName) => {
    setSelectedTags(selectedTags.filter((t) => t.name !== tagName));
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newTags = [...selectedTags];
    const draggedTag = newTags[draggedIndex];
    newTags.splice(draggedIndex, 1);
    newTags.splice(index, 0, draggedTag);

    setSelectedTags(newTags);
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleSave = () => {
    const preferences = {
      tags: selectedTags,
      mode: filterMode,
    };
    localStorage.setItem("projectPreferences", JSON.stringify(preferences));
    onSave(preferences);
    toast.success("Preferences saved successfully!");
    onOpenChange(false);
  };

  const isTagSelected = (tagName) => {
    return selectedTags.some((t) => t.name === tagName);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Only dark pages open this, and its portal sits outside their .dark. */}
      <DialogContent className="dark flex h-[85vh] w-[95vw] max-w-4xl flex-col gap-0 overflow-hidden rounded-[var(--matte-r-card)] p-0 sm:h-[75vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4 border-b">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <FunnelIcon className="h-4 w-4 text-muted-foreground sm:h-5 sm:w-5" aria-hidden="true" />
              Personalize Your Feed
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Select topics to customize what projects appear in your feed.
            </DialogDescription>
          </DialogHeader>

          {/* Steps - inline - hidden on mobile */}
          <div className="hidden sm:flex items-center gap-6 mt-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-matte-selected text-xs font-medium text-matte-text">
                1
              </span>
              <span>Select topics</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-matte-selected text-xs font-medium text-matte-text">
                2
              </span>
              <span>Reorder priority</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-matte-selected text-xs font-medium text-matte-text">
                3
              </span>
              <span>Save changes</span>
            </div>
          </div>
        </div>

        {/* Main Content - Stack on mobile, side by side on desktop */}
        <div className="flex flex-col sm:flex-row flex-1 min-h-0 overflow-hidden">
          {/* Left Panel - Available Topics */}
          <div className="flex-1 flex flex-col min-w-0 border-b sm:border-b-0 sm:border-r max-h-[45%] sm:max-h-none">
            <div className="px-3 sm:px-4 py-2 sm:py-3 border-b">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-medium">
                  Available Topics
                </h3>
                {loading && (
                  <CircleNotchIcon className="w-4 h-4 animate-spin text-muted-foreground" />
                )}
              </div>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-4 space-y-5">
                {/* Add Custom Category */}
                {!showAddCategory ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddCategory(true)}
                    disabled={!user}
                    className="w-full"
                  >
                    <PlusIcon className="w-4 h-4 mr-2" />
                    Add Custom Category
                    {!user && (
                      <span className="ml-2 text-xs text-quiet">
                        (Login required)
                      </span>
                    )}
                  </Button>
                ) : (
                  <div className="space-y-3 rounded-lg border bg-matte-surface p-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={newCategoryIcon}
                        onChange={(e) => setNewCategoryIcon(e.target.value)}
                        aria-label="Icon"
                        className="ui-field h-9 w-12 cursor-pointer text-center text-lg [&>option]:bg-matte-raised"
                      >
                        {EMOJI_OPTIONS.map((emoji) => (
                          <option key={emoji} value={emoji}>
                            {emoji}
                          </option>
                        ))}
                      </select>
                      <Input
                        placeholder="Category name"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        className="flex-1 h-9"
                        maxLength={30}
                      />
                      <select
                        value={newCategoryType}
                        onChange={(e) => setNewCategoryType(e.target.value)}
                        aria-label="Type"
                        className="ui-field h-9 px-2 text-sm [&>option]:bg-matte-raised"
                      >
                        <option value="custom">Custom</option>
                        <option value="programming">Programming</option>
                        <option value="technology">Technology</option>
                        <option value="application">Application</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleAddCategory}
                        disabled={isAdding || !newCategoryName.trim()}
                        className="flex-1"
                      >
                        {isAdding ? (
                          <>
                            <CircleNotchIcon className="w-3 h-3 mr-2 animate-spin" />
                            Adding...
                          </>
                        ) : (
                          <>
                            <PlusIcon className="w-3 h-3 mr-2" />
                            Add
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setShowAddCategory(false);
                          setNewCategoryName("");
                          setNewCategoryIcon("🏷️");
                          setNewCategoryType("custom");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {/* Categories */}
                {loading && categories.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <CircleNotchIcon className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  Object.entries(groupedCategories).map(
                    ([categoryType, tags]) => (
                      <div key={categoryType}>
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                            {categoryType}
                          </h4>
                          <span className="text-xs text-muted-foreground">
                            ({tags.length})
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {tags.map((tag) => (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => handleTagClick(tag)}
                              aria-pressed={isTagSelected(tag.name)}
                              className={`ui-chip h-8 px-2.5 ${isTagSelected(tag.name) ? "ui-chip-on" : ""}`}
                            >
                              {isTagSelected(tag.name) && (
                                <CheckIcon className="h-3 w-3 text-matte-sage" weight="bold" aria-hidden="true" />
                              )}
                              <span className="opacity-80 grayscale">{tag.icon}</span>
                              <span>{tag.name}</span>
                              {tag.usage_count > 0 && (
                                <span className="text-xs text-matte-quiet">
                                  ({tag.usage_count})
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  )
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right Panel - Selected Topics */}
          <div className="w-full sm:w-[280px] flex flex-1 flex-col sm:flex-initial">
            <div className="px-3 sm:px-4 py-2 sm:py-3 border-b">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-medium">
                  Selected ({selectedTags.length}/20)
                </h3>
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="ui-link rounded text-xs"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Filter Mode */}
            <div className="px-4 py-2 border-b flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Filter mode</span>
              <div className="flex items-center gap-1.5 text-xs">
                <span
                  className={
                    filterMode === "OR"
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }
                >
                  Any
                </span>
                <Switch
                  checked={filterMode === "AND"}
                  onCheckedChange={(checked) =>
                    setFilterMode(checked ? "AND" : "OR")
                  }
                  aria-label="Match all topics"
                  className="scale-75"
                />
                <span
                  className={
                    filterMode === "AND"
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }
                >
                  All
                </span>
              </div>
            </div>

            {/* Selected List */}
            <ScrollArea className="flex-1">
              <div className="p-3">
                {selectedTags.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <div className="w-10 h-10 rounded-full bg-matte-hover flex items-center justify-center mb-3">
                      <PlusIcon className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <p className="text-sm font-medium">No topics selected</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Click topics on the left to add them
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {selectedTags.map((tag, index) => (
                      <div
                        key={tag.name}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`group flex cursor-move items-center gap-2 rounded-md bg-matte-surface px-2 py-1 transition-colors duration-150 hover:bg-matte-hover ${
                          draggedIndex === index ? "opacity-50" : ""
                        }`}
                      >
                        <DotsSixVerticalIcon className="w-3 h-3 text-quiet shrink-0" />
                        <span className="shrink-0 text-sm opacity-80 grayscale">{tag.icon}</span>
                        <span className="text-sm flex-1 truncate">
                          {tag.name}
                        </span>
                        <span className="text-[11px] text-quiet">
                          #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag.name)}
                          aria-label={`Remove ${tag.name}`}
                          className="ui-icon-btn h-7 w-7 rounded-[var(--matte-r-inner)] hover:bg-matte-selected"
                        >
                          <XIcon className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t flex items-center justify-between gap-2">
          <p className="hidden text-xs text-quiet sm:block">
            {selectedTags.length === 0
              ? "Select at least one topic"
              : `${selectedTags.length} topic${
                  selectedTags.length > 1 ? "s" : ""
                } selected`}
          </p>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 sm:flex-initial text-sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={selectedTags.length === 0}
              className="flex-1 sm:flex-initial text-sm"
            >
              <CheckCircleIcon className="w-4 h-4 mr-2" />
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
