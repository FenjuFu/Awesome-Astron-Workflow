import test from 'node:test';
import assert from 'node:assert/strict';
import {runPlayground} from '../../api/_lib/playground-core.js';
const call=html=>runPlayground({prompt:'Test document'}, {ASTRON_MAAS_API_KEY:'test-only'}, async()=>new Response(JSON.stringify({choices:[{message:{content:html},finish_reason:'stop'}]})));
test('stray tokens between doctype and root do not render into downloaded HTML',async()=>{for(const extra of ['>','<“>','\n>\n>']){const r=await call('<!DOCTYPE html>'+extra+'<html><body><h1>Hello</h1></body></html>');assert.equal(r.status,200);assert.match(r.json.html,/^<!DOCTYPE html>\n<html>/);}});
test('empty shell is rejected instead of reporting a working app',async()=>{const r=await call('<!DOCTYPE html><html><head><style>body{color:red}</style></head><script>let a=1;</script></html>');assert.equal(r.status,422);});
test('broken JavaScript is rejected before preview and download',async()=>{const r=await call('<!DOCTYPE html><html><body><h1>Test</h1><script>function broken( {</script></body></html>');assert.equal(r.status,422);});
test('complete HTML with inline interactions is preserved',async()=>{const html='<!DOCTYPE html><html><body><button onclick="this.textContent=2">1</button></body></html>';const r=await call(html);assert.equal(r.status,200);assert.match(r.json.html,/onclick/);});
test('unclosed style tags cannot hide the application and pass validation',async()=>{const r=await call('<!DOCTYPE html><html><head><style>body{color:red}<button>Hidden</button><script>let a=1;</script></html>');assert.equal(r.status,422);});
test('candy generation preserves explicitly supplied core including initial reset',async()=>{
 const source="const icons=[];\nfunction reset(){document.getElementById('score').textContent='ready';}\nreset();";
 const prompt='Create a beautiful candy-matching game. Keep this game logic unchanged;\n'+source;
 const generated='<!DOCTYPE html><html><body><p id="score"></p><p id="moves"></p><p id="message"></p><div id="board"></div><script>function reset(){}</script></body></html>';
 const r=await runPlayground({prompt},{ASTRON_MAAS_API_KEY:'test-only'},async()=>new Response(JSON.stringify({choices:[{message:{content:generated}}]})));
 assert.equal(r.status,200);assert.ok(r.json.html.includes(source));assert.equal((r.json.html.match(/<script>/g)||[]).length,1);
});
test('repair a stray numeric token in the opening html tag',async()=>{const r=await call('<!DOCTYPE html>\n<1\nhtml lang="zh-CN"><head></head><body><h1>Hello</h1></body></html>');assert.equal(r.status,200);assert.match(r.json.html,/^<!DOCTYPE html>\n<html lang=/);assert(!r.json.html.includes('<1'));});

const fakePage = '<!DOCTYPE html><html><body><h1>Demo</h1></body></html>';
async function captureGenerationSystem(body) {
  let system;
  const result = await runPlayground(body, { ASTRON_MAAS_API_KEY: 'test-only' }, async (_url, options) => {
    system = JSON.parse(options.body).messages[0].content;
    return new Response(JSON.stringify({ choices: [{ message: { content: fakePage }, finish_reason: 'stop' }] }));
  });
  assert.equal(result.status, 200);
  return system;
}
test('explicit Chinese page language overrides English scaffold and interface default', async () => {
  const system = await captureGenerationSystem({
    locale: 'en',
    prompt: '生成中文网页：Make a checklist. Preserve this exact structure: <h1>Daily checklist</h1>',
  });
  assert.match(system, /directive requires Simplified Chinese \(zh-CN\)/);
  assert.match(system, /example UI wording/);
});
test('a new page defaults to the interface language and accepts an English override', async () => {
  assert.match(await captureGenerationSystem({ locale: 'zh-CN', prompt: 'Make a checklist' }), /Default to Simplified Chinese/);
  assert.match(await captureGenerationSystem({ locale: 'en', prompt: 'Make a checklist' }), /Default to English/);
  assert.match(await captureGenerationSystem({ locale: 'zh-CN', prompt: 'Create an English webpage: Make a checklist' }), /directive requires English/);
});
test('an ordinary edit retains the existing page language', async () => {
  const system = await captureGenerationSystem({ locale: 'zh-CN', html: fakePage, prompt: 'Make the title bigger' });
  assert.match(system, /Keep the existing webpage's language/);
  assert.doesNotMatch(system, /Default to Simplified Chinese/);
});
test('Chinese candy generation retains the template logic and localizes its runtime text', async () => {
  const source = "const icons=[];\nfunction reset(){document.getElementById('message').textContent='Game over — restart to play again';}\nreset();";
  const prompt = '生成中文网页：Create a beautiful candy-matching game. Keep this game logic unchanged;\n' + source;
  const generated = '<!DOCTYPE html><html lang="zh-CN"><body><p id="score"></p><p id="moves"></p><p id="message"></p><div id="board"></div><script>function reset(){}</script></body></html>';
  const result = await runPlayground({prompt}, {ASTRON_MAAS_API_KEY:'test-only'}, async () =>
    new Response(JSON.stringify({choices:[{message:{content:generated}}]})));
  assert.equal(result.status, 200);
  assert.ok(result.json.html.includes(source.replace('Game over — restart to play again', '游戏结束，点击重新开始')));
});

test('legacy English checklist scaffold becomes Chinese without changing controls', async () => {
  const legacy = 'Make a beautiful well-spaced daily checklist with exactly five initially unchecked items: Drink water, Stretch, Read 10 pages, Take a walk, Plan tomorrow. Use the exact body structure: <main><h1>Daily checklist</h1>';
  const legacyHtml = '<!DOCTYPE html><html lang="en"><head><title>Daily checklist</title></head><body><main><h1>Daily checklist</h1><label><input type="checkbox">Drink water</label><p id="count">Completed: 0 / 5</p><button id="reset">Reset</button></main><script>const Reset = 1;document.getElementById("count").textContent="Completed: "+0+" / 5";</script></body></html>';
  const result = await runPlayground({prompt:'生成中文网页：'+legacy}, {ASTRON_MAAS_API_KEY:'test-only'}, async (_url, options) => {
    const prompt=JSON.parse(options.body).messages.at(-1).content;
    assert.match(prompt, /喝水、|喝水,/);
    assert.doesNotMatch(prompt, /Drink water|Daily checklist/);
    return new Response(JSON.stringify({choices:[{message:{content:legacyHtml},finish_reason:'stop'}]}));
  });
  assert.equal(result.status,200);
  assert.match(result.json.html, /<html lang="zh-CN">/);
  assert.match(result.json.html, /const Reset = 1;/);
  assert.match(result.json.html, /<label><input type="checkbox">喝水<\/label>/);
  assert.match(result.json.html, /id="reset">重置<\/button>/);
  assert.ok(result.json.html.includes('textContent="已完成："+0'));
  assert.doesNotMatch(result.json.html, /Daily checklist|Completed:|Drink water/);
  const english=await runPlayground({prompt:legacy, locale:'en'}, {ASTRON_MAAS_API_KEY:'test-only'}, async ()=>
    new Response(JSON.stringify({choices:[{message:{content:legacyHtml},finish_reason:'stop'}]})));
  assert.match(english.json.html,/Drink water/);
});
