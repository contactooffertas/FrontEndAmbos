import {test} from "node:test";
import assert from "node:assert/strict";
import {afterClear,rememberClearCutoff,visibleChatMessages,withoutClearedPreview} from "../app/lib/chatClearState.ts";
const cutoff="2026-12-29T16:00:00.000Z", then="2026-12-29T15:59:00.000Z", later="2026-12-29T16:01:00.000Z";
test("a late REST history response cannot resurrect messages cleared for this chat",()=>{
  const cutoffs=new Map();
  rememberClearCutoff(cutoffs,"a",cutoff);
  const data=[{_id:"old",createdAt:then},{_id:"new",createdAt:later}];
  assert.deepEqual(visibleChatMessages(cutoffs,"a",data,then).map(m=>m._id),["new"]);
  assert.equal(afterClear(cutoffs,"a",cutoff),false);
  assert.equal(afterClear(cutoffs,"b",then),true);
});
test("another tab's server cutoff immediately hides old history and sidebar preview",()=>{
  const cutoffs=new Map();
  const chat={_id:"a",clearedAt:cutoff,lastMessage:{createdAt:then},unreadCount:5};
  const result=withoutClearedPreview(cutoffs,chat);
  assert.equal(result.lastMessage,null);
  assert.equal(result.unreadCount,0);
  assert.equal(visibleChatMessages(cutoffs,"a",[{createdAt:then}]).length,0);
});
test("messages that arrive after clearing remain visible and retain their preview",()=>{
  const cutoffs=new Map();
  rememberClearCutoff(cutoffs,"a",cutoff);
  const chat={_id:"a",lastMessage:{createdAt:later},unreadCount:1};
  assert.equal(withoutClearedPreview(cutoffs,chat).unreadCount,1);
  assert.equal(afterClear(cutoffs,"a",later),true);
  assert.equal(rememberClearCutoff(cutoffs,"a",then),Date.parse(cutoff));
});
