"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Crown,
  Loader2,
  LogOut,
  Search,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/useDebounce";
import { createClient } from "@/lib/supabase/client";
import {
  addGroupMembers,
  deleteGroupConversation,
  leaveGroupConversation,
  removeGroupMember,
  updateGroupName,
  updateMemberRole,
  uploadGroupAvatar,
} from "@/services/conversation.service";
import { searchUsersByUsername } from "@/services/profile.service";
import type { ConversationDetails, ConversationRole } from "@/types/chat";
import type { PublicProfile } from "@/types/profile";

interface GroupParticipantsPanelProps {
  conversation: ConversationDetails;
  currentUserId: string;
  onUpdated: () => Promise<void>;
  onCloseSheet: () => void;
}

export function GroupParticipantsPanel({
  conversation,
  currentUserId,
  onUpdated,
  onCloseSheet,
}: GroupParticipantsPanelProps) {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const isOwner = conversation.my_role === "owner";
  const isAdmin =
    conversation.my_role === "owner" || conversation.my_role === "admin";

  const [prevPropName, setPrevPropName] = useState(conversation.name ?? "");
  const [groupName, setGroupName] = useState(conversation.name ?? "");
  if ((conversation.name ?? "") !== prevPropName) {
    setPrevPropName(conversation.name ?? "");
    setGroupName(conversation.name ?? "");
  }

  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [addQuery, setAddQuery] = useState("");
  const debouncedAddQuery = useDebounce(addQuery, 300);
  const [searchResults, setSearchResults] = useState<PublicProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leavingOrDeleting, setLeavingOrDeleting] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;

    const cleaned = debouncedAddQuery.trim().replace(/^@+/, "");
    if (cleaned.length < 2) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setSearching(true);
        }
        return searchUsersByUsername(supabase, cleaned);
      })
      .then((rows) => {
        if (cancelled) return;
        const existingIds = new Set(conversation.members.map((m) => m.user_id));
        setSearchResults(rows.filter((u) => !existingIds.has(u.id)));
      })
      .catch(() => {
        if (!cancelled) setSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedAddQuery, isAdmin, conversation.members]);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || savingName) return;

    setSavingName(true);
    try {
      const supabase = createClient();
      await updateGroupName(supabase, conversation.id, groupName);
      toast.success("Group name updated.");
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update group name."
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;

    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      await uploadGroupAvatar(supabase, conversation.id, file);
      toast.success("Group picture updated.");
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload group picture."
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  }

  async function handleAddMember(user: PublicProfile) {
    if (!isAdmin || busyUserId) return;
    setBusyUserId(user.id);
    try {
      const supabase = createClient();
      await addGroupMembers(supabase, conversation.id, [user.id]);
      toast.success(`Added @${user.username} to the group.`);
      setAddQuery("");
      setSearchResults([]);
      await onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add member.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRoleChange(
    targetUserId: string,
    newRole: ConversationRole,
    username: string
  ) {
    if (!isOwner || busyUserId) return;
    setBusyUserId(targetUserId);
    try {
      const supabase = createClient();
      await updateMemberRole(supabase, conversation.id, targetUserId, newRole);
      if (newRole === "owner") {
        toast.success(`Transferred group ownership to @${username}.`);
      } else {
        toast.success(`Updated @${username} to ${newRole}.`);
      }
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update member role."
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRemoveMember(targetUserId: string, username: string) {
    if (busyUserId) return;
    setBusyUserId(targetUserId);
    try {
      const supabase = createClient();
      await removeGroupMember(supabase, conversation.id, targetUserId);
      toast.success(`Removed @${username} from the group.`);
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove member."
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleLeaveGroup() {
    if (isOwner || leavingOrDeleting) return;
    setLeavingOrDeleting(true);
    try {
      const supabase = createClient();
      await leaveGroupConversation(supabase, conversation.id, currentUserId);
      toast.success("You left the group.");
      onCloseSheet();
      router.push("/chat");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to leave group.");
      setLeavingOrDeleting(false);
    }
  }

  async function handleDeleteGroup() {
    if (!isOwner || leavingOrDeleting) return;
    setLeavingOrDeleting(true);
    try {
      const supabase = createClient();
      await deleteGroupConversation(supabase, conversation.id);
      toast.success("Group deleted.");
      onCloseSheet();
      router.push("/chat");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete group."
      );
      setLeavingOrDeleting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
      {/* Group Avatar & Name */}
      <div className="flex items-center gap-3.5">
        <div className="relative shrink-0">
          <Avatar className="size-14 border border-border">
            {conversation.avatar_url && (
              <AvatarImage
                src={conversation.avatar_url}
                alt={conversation.name || "Group avatar"}
              />
            )}
            <AvatarFallback className="bg-primary/10 text-primary">
              <Users className="size-6" />
            </AvatarFallback>
          </Avatar>
          {isAdmin && (
            <>
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-accent disabled:opacity-50"
                title="Change group picture"
              >
                {uploadingAvatar ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Camera className="size-3" />
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => void handleAvatarChange(e)}
                className="hidden"
              />
            </>
          )}
        </div>

        {isAdmin ? (
          <form
            onSubmit={(e) => void handleSaveName(e)}
            className="flex flex-1 items-end gap-2"
          >
            <div className="flex-1 space-y-1">
              <Label htmlFor="edit-group-name" className="text-xs">
                Group name
              </Label>
              <Input
                id="edit-group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                maxLength={80}
                className="h-8 text-sm"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={
                savingName ||
                groupName.trim().length === 0 ||
                groupName.trim() === (conversation.name ?? "")
              }
            >
              {savingName ? <Loader2 className="size-3.5 animate-spin" /> : "Save"}
            </Button>
          </form>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">
              {conversation.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {conversation.members.length} participants
            </p>
          </div>
        )}
      </div>

      {/* Add Members (Owner / Admin only) */}
      {isAdmin && (
        <div className="space-y-2">
          <Label htmlFor="add-group-member" className="text-xs font-medium">
            Add participant by @username
          </Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="add-group-member"
              type="search"
              placeholder="Search @username..."
              value={addQuery}
              onChange={(e) => {
                const val = e.target.value;
                setAddQuery(val);
                if (val.trim().replace(/^@+/, "").length < 2) {
                  setSearchResults([]);
                  setSearching(false);
                }
              }}
              className="h-8 pl-8 font-mono text-xs"
            />
          </div>

          {(searching || searchResults.length > 0) && (
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/20 p-1.5">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" />
                  Searching...
                </div>
              ) : (
                searchResults.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    disabled={busyUserId === user.id}
                    onClick={() => void handleAddMember(user)}
                    className="flex w-full items-center gap-2 rounded-md bg-card p-1.5 text-left text-xs transition hover:bg-accent"
                  >
                    <Avatar className="size-7">
                      {user.avatar_url && (
                        <AvatarImage
                          src={user.avatar_url}
                          alt={user.display_name || user.username}
                        />
                      )}
                      <AvatarFallback className="text-[10px]">
                        {getInitials(user.display_name, user.username)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {user.display_name || `@${user.username}`}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        @{user.username}
                      </p>
                    </div>
                    <UserPlus className="size-3.5 shrink-0 text-primary" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Member List */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          Participants ({conversation.members.length})
        </p>

        <div className="space-y-1.5">
          {conversation.members.map((member) => {
            const profile = member.profile;
            const username = profile?.username ?? "unknown";
            const isSelf = member.user_id === currentUserId;
            const isBusy = busyUserId === member.user_id;

            const canRemove =
              !isSelf &&
              ((isOwner && member.role !== "owner") ||
                (isAdmin && member.role === "member"));

            return (
              <div
                key={member.user_id}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-card p-2"
              >
                <Avatar className="size-9 shrink-0">
                  {profile?.avatar_url && (
                    <AvatarImage
                      src={profile.avatar_url}
                      alt={profile.display_name || username}
                    />
                  )}
                  <AvatarFallback className="text-xs">
                    {getInitials(profile?.display_name ?? null, username)}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-medium">
                      {profile?.display_name || `@${username}`}
                    </p>
                    {isSelf && (
                      <span className="text-[11px] text-muted-foreground">
                        (You)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      @{username}
                    </span>
                    {member.role !== "member" && (
                      <Badge
                        variant={
                          member.role === "owner" ? "default" : "secondary"
                        }
                        className="h-4 px-1.5 text-[10px]"
                      >
                        {member.role}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Role & Removal Controls */}
                <div className="flex shrink-0 items-center gap-1">
                  {isOwner && !isSelf && (
                    <>
                      {member.role === "member" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={isBusy}
                          onClick={() =>
                            void handleRoleChange(
                              member.user_id,
                              "admin",
                              username
                            )
                          }
                          title="Promote to admin"
                        >
                          <Shield className="size-3.5" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={isBusy}
                          onClick={() =>
                            void handleRoleChange(
                              member.user_id,
                              "member",
                              username
                            )
                          }
                          title="Demote to member"
                        >
                          <Shield className="size-3.5 text-primary" />
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={isBusy}
                        onClick={() =>
                          void handleRoleChange(
                            member.user_id,
                            "owner",
                            username
                          )
                        }
                        title="Transfer ownership"
                      >
                        <Crown className="size-3.5" />
                      </Button>
                    </>
                  )}

                  {canRemove && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={isBusy}
                      onClick={() =>
                        void handleRemoveMember(member.user_id, username)
                      }
                      title="Remove from group"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      {isBusy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <UserMinus className="size-3.5" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Leave or Delete Group */}
      <div className="mt-auto space-y-2 border-t border-border pt-4">
        {isOwner ? (
          <div className="space-y-2">
            <p className="text-[11px] text-muted-foreground">
              As group owner, transfer ownership to another member before
              leaving, or delete the group for everyone.
            </p>
            {!confirmDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="size-4" />
                Delete Group
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={leavingOrDeleting}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="flex-1"
                  disabled={leavingOrDeleting}
                  onClick={() => void handleDeleteGroup()}
                >
                  {leavingOrDeleting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Confirm Delete"
                  )}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={leavingOrDeleting}
            onClick={() => void handleLeaveGroup()}
          >
            {leavingOrDeleting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <LogOut className="size-4" />
                Leave Group
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
