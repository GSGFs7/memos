import { memo } from "react";

import { State } from "@/types/proto/api/common_pb";
import type { Memo, Reaction } from "@/types/proto/api/memo_service_pb";
import { useReactionGroups } from "./hooks";
import ReactionSelector from "./ReactionSelector";
import ReactionView from "./ReactionView";

interface Props {
  memo: Memo;
  reactions: Reaction[];
}

const MemoReactionListView = (props: Props) => {
  const { memo: memoData, reactions } = props;

  const reactionGroup = useReactionGroups(reactions);
  const readonly = memoData.state === State.ARCHIVED;

  if (reactions.length === 0) {
    return null;
  }

  return (
    // Chips are filled surfaces, so their box edge, not their padding, sits on the text edge.
    <div className="flex w-full flex-row flex-wrap items-center justify-start gap-1 select-none">
      {Array.from(reactionGroup).map(([reactionType, group]) => (
        <ReactionView
          key={reactionType}
          memo={memoData}
          reactionType={reactionType}
          count={group.names.length + group.anonymousCount}
          names={group.names}
        />
      ))}
      {!readonly && <ReactionSelector memo={memoData} />}
    </div>
  );
};

export default memo(MemoReactionListView);
