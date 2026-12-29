import { Toggle } from "@usememos/ui";
import { useInstance } from "@/contexts/InstanceContext";
import { emojiName } from "@/lib/emoji";
import { cn } from "@/lib/utils";
import type { Memo } from "@/types/proto/api/memo_service_pb";
import { useReactionActions } from "./hooks";
import ReactionContent from "./ReactionContent";
import ReactionPreview from "./ReactionPreview";

interface Props {
  memo: Memo;
  reactionType: string;
  count: number;
  names: string[];
}

const ReactionView = ({ memo, reactionType, count, names }: Props) => {
  const { hasReacted, handleReactionClick, isPending, canReact, canWithdraw, challengeDialog, anonymous } = useReactionActions({ memo });
  const { memoRelatedSetting } = useInstance();
  const pressed = hasReacted(reactionType);
  const clickable =
    (canReact && (!anonymous || (!pressed && memoRelatedSetting.reactions.includes(reactionType)))) || (canWithdraw && pressed);
  const stickers = memoRelatedSetting.reactionStickers;
  const label = (
    <span className="inline-flex items-center gap-1">
      <span className="mu-body">
        <ReactionContent reactionType={reactionType} stickers={stickers} className="size-5" />
      </span>
      <span className="mu-caption tabular-nums">{count}</span>
    </span>
  );
  const accessibleName = `${stickers[reactionType]?.name ?? emojiName(reactionType)}: ${count}${names.length ? " · " + names.join(", ") : ""}`;

  return (
    <>
      <ReactionPreview reactionType={reactionType} names={names} count={count}>
        {clickable ? (
          <Toggle
            variant="soft"
            shape="pill"
            size="sm"
            className="shrink-0"
            aria-label={accessibleName}
            aria-disabled={isPending}
            pressed={pressed}
            onPressedChange={() => {
              handleReactionClick(reactionType);
            }}
          >
            {label}
          </Toggle>
        ) : (
          <span
            aria-label={accessibleName}
            className={cn(
              "inline-flex h-6 shrink-0 items-center rounded-mu-full px-2",
              pressed ? "bg-mu-selected text-mu-text" : "bg-mu-hover text-mu-text-secondary",
            )}
          >
            {label}
          </span>
        )}
      </ReactionPreview>
      {challengeDialog}
    </>
  );
};
export default ReactionView;
