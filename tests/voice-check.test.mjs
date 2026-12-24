import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { storyAudioItems } from '../data/story-lessons.js';

// 单独念一个词时，配音服务可能读成英语（2026-12-24：was 等 23 个词错了 9 个）。所以录音不光要有，还要查过读音。
// 步骤见 docs/engineering.md「录音」。
test('每条录音都查过读音：单个词有人听过，其余机器查过、可疑的有人听过', () => {
  const dir = new URL('../audio/story/', import.meta.url);
  const checked = JSON.parse(readFileSync(new URL('../tools/voice-check.json', import.meta.url), 'utf8'));
  const todo = [];
  for (const { voice, text } of storyAudioItems()) {
    const id = createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 12);
    const file = new URL(`${id}.mp3`, dir);
    if (!existsSync(file)) continue; // 缺录音由 heft.test.mjs 报
    const c = checked[id];
    const say = why => todo.push(`${id}「${text}」${why}`);
    if (c?.hash !== createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 12)) say('没查过，或查完又重录了');
    else if (c.human === 'bad' || c.human === 'unsure') say('听出有问题，还没处理');
    else if (c.human === 'ok') continue;
    else if (text.trim().split(/\s+/).length === 1) say('单个词要有人听过');
    else if (!c.heard) say('机器没查过');
    else if (c.doubt?.length) say(`机器觉得可疑（${c.doubt.join('、')}），要有人听过`);
  }
  assert.equal(todo.length, 0, `${todo.length} 条录音没过读音检查，先跑 check_voice.py 和 voice_review.py：\n${todo.slice(0, 12).join('\n')}`);
});
