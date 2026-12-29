import { useQueryClient } from "@tanstack/react-query";
import { createElement, useMemo, useState, useSyncExternalStore } from "react";
import { CHALLENGE_TOKEN_HEADER } from "@/components/ChallengeWidget";
import { memoServiceClient } from "@/connect";
import { useInstance } from "@/contexts/InstanceContext";
import { useResolvedUsersByNames } from "@/contexts/MentionResolutionContext";
import useCurrentUser from "@/hooks/useCurrentUser";
import { memoKeys } from "@/hooks/useMemoQueries";
import { useToggleReaction } from "@/hooks/useReactionQueries";
import { useSpaces } from "@/hooks/useSpaceQueries";
import { extractUsernameFromName } from "@/lib/resource-names";
import { showErrorToast } from "@/lib/toast";
import { State } from "@/types/proto/api/common_pb";
import type { Memo, Reaction } from "@/types/proto/api/memo_service_pb";
import { Visibility } from "@/types/proto/api/memo_service_pb";
import { SpaceMember_Role } from "@/types/proto/api/space_service_pb";
import { useTranslate } from "@/utils/i18n";
import { isSuperUser } from "@/utils/user";
import AnonymousReactionDialog from "./AnonymousReactionDialog";
import {
  anonymousReactionRevision,
  finishAnonymousReaction,
  hasAnonymousReaction,
  startAnonymousReaction,
  subscribeAnonymousReactions,
} from "./anonymous-reactions";

export const useReactionGroups = (reactions: Reaction[]) => {
  const creatorNames = useMemo(() => reactions.flatMap((reaction) => (reaction.creator ? [reaction.creator] : [])), [reactions]);
  const users = useResolvedUsersByNames(creatorNames);
  return useMemo(() => {
    const groups = new Map<string, { anonymousCount: number; names: string[] }>();
    for (const reaction of reactions) {
      const group = groups.get(reaction.reactionType) ?? { anonymousCount: 0, names: [] };
      const user = users.get(reaction.creator);
      group.anonymousCount += Number(reaction.anonymousCount);
      if (reaction.creator) group.names.push(user?.displayName || user?.username || extractUsernameFromName(reaction.creator));
      groups.set(reaction.reactionType, group);
    }
    return groups;
  }, [reactions, users]);
};

export const useReactionActions = ({ memo }: { memo: Memo }) => {
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();
  const { profile, memoRelatedSetting } = useInstance();
  const t = useTranslate();
  useSyncExternalStore(subscribeAnonymousReactions, anonymousReactionRevision);
  const [reactionType, setReactionType] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const refreshMemo = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: memoKeys.detail(memo.name) }),
      queryClient.invalidateQueries({ queryKey: memoKeys.lists() }),
      ...(memo.parent ? [queryClient.invalidateQueries({ queryKey: memoKeys.comments(memo.parent) })] : []),
    ]);
  };

  const submitAnonymousReaction = async (token: string) => {
    if (!reactionType || !token || pending || !startAnonymousReaction(memo.name, reactionType)) return;
    const selectedType = reactionType;
    setPending(true);
    try {
      await memoServiceClient.addAnonymousMemoReaction(
        { parent: memo.name, reactionType: selectedType },
        { headers: { [CHALLENGE_TOKEN_HEADER]: token } },
      );
      finishAnonymousReaction(memo.name, selectedType, true);
      setReactionType(null);

      // A refresh failure must not turn an accepted addition into a failed submission.
      await refreshMemo().catch((error: unknown) => console.error(error));
    } catch {
      finishAnonymousReaction(memo.name, selectedType, false);
      showErrorToast(t("memo.anonymous-reaction-error"));
      setReactionType(null);
    } finally {
      setPending(false);
    }
  };

  const challengeDialog = createElement(AnonymousReactionDialog, {
    reactionType,
    challenge: profile.anonymousReactionChallenge,
    pending,
    onToken: (token) => {
      if (token) void submitAnonymousReaction(token);
    },
    onError: () => {
      if (!reactionType || pending) return;
      showErrorToast(t("memo.anonymous-reaction-error"));
      setReactionType(null);
    },
    onClose: () => {
      setReactionType(null);
    },
  });

  const admin = isSuperUser(currentUser);
  const { data: spaces } = useSpaces(currentUser?.name, { enabled: Boolean(memo.space) && !admin });
  const role = spaces?.find((space) => space.name === memo.space)?.currentUserRole;
  const active = Boolean(currentUser) && currentUser?.state !== State.ARCHIVED && memo.state !== State.ARCHIVED;
  const anonymous =
    !currentUser &&
    Boolean(profile.anonymousReactionChallenge && memo.visibility === Visibility.PUBLIC && !memo.space && memo.state !== State.ARCHIVED);
  const canReact =
    anonymous ||
    (active &&
      (admin ||
        ((!memo.space || role === SpaceMember_Role.ADMIN || role === SpaceMember_Role.USER) &&
          (memo.visibility !== Visibility.PRIVATE || memo.creator === currentUser?.name))));
  const { toggleReaction, isPending } = useToggleReaction(memo, currentUser?.name);
  const hasReacted = (reactionType: string) =>
    !currentUser
      ? hasAnonymousReaction(memo.name, reactionType)
      : memo.reactions.some((reaction) => reaction.reactionType === reactionType && reaction.creator === currentUser?.name);

  const handleReactionClick = (reactionType: string) => {
    if (anonymous && !pending && !hasReacted(reactionType) && memoRelatedSetting.reactions.includes(reactionType)) {
      setReactionType(reactionType);
      return true;
    }
    if (!active || (!canReact && !hasReacted(reactionType))) return false;
    return toggleReaction(reactionType);
  };

  return { hasReacted, handleReactionClick, isPending: isPending || pending, canReact, canWithdraw: active, challengeDialog, anonymous };
};
