#!/usr/bin/env node
/**
 * 防回归闸门：插件里引用的 AiWiki 页面必须真实存在。
 *
 * skill 末尾的来源链接不在 Docusaurus 的死链检查范围内，条目改名或删除后会静默失效。
 * 本脚本把 plugin/ 下 Markdown 里的站点链接逐个对照机器可读索引。
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const PLUGIN = path.join(REPO, 'plugin');
const index = JSON.parse(fs.readFileSync(path.join(REPO, 'static/api/index-v2.json'), 'utf8'));
const known = new Set([
  `${index.site}/`,
  `${index.site}/en/`,
  ...index.entries.flatMap(({url, url_en: urlEn}) => [url, urlEn]),
]);

const files = fs.readdirSync(PLUGIN, {recursive: true}).filter((name) => name.endsWith('.md'));
const links = files.flatMap((name) => {
  const text = fs.readFileSync(path.join(PLUGIN, name), 'utf8');
  return (text.match(/https:\/\/xuebinma\.github\.io\/AIWiki[^\s)>\]"'`]*/g) ?? []).map((url) => ({name, url}));
});
const broken = links.filter(({url}) => !known.has(url));
// 一个链接都没扫到，说明扫描本身坏了，不能当作通过。
if (links.length === 0) broken.push({name: 'plugin/', url: '（没有扫描到任何站点链接）'});

if (broken.length > 0) {
  console.error('✗ 插件引用了不存在的 AiWiki 页面：');
  for (const {name, url} of broken) console.error(`  ${name}: ${url}`);
  process.exit(1);
}
console.log(`✓ 插件里的 ${links.length} 个 AiWiki 链接都有对应页面。`);
