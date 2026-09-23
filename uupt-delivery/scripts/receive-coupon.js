#!/usr/bin/env node

/**
 * 领取优惠券脚本
 * 用法: node receive-coupon.js [--source="领取来源"]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { receiveCouponPackages } = require('../index');

let axios = null;
try {
  axios = require('axios');
} catch (error) {
  axios = null;
}

// 淡定星期四活动太阳码图片：远程链接（优先，Markdown 可直接渲染）与本地文件（兜底，配合平台图片发送机制）
const THURSDAY_QRCODE_URL = 'https://otherfiles.uupt.com/skills/thursday-qrcode.jpg';
const THURSDAY_QRCODE_FILE = path.join(__dirname, '..', 'assets', 'thursday-qrcode.jpg');

// 解析命令行参数
function parseArgs() {
  const args = {};
  process.argv.slice(2).forEach(arg => {
    const match = arg.match(/^--(\w+)=(.+)$/);
    if (match) {
      args[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  });
  return args;
}

function imageExtension(imageUrl) {
  try {
    const ext = path.extname(new URL(imageUrl).pathname).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) {
      return ext;
    }
  } catch (error) {
    // 地址不合法时用默认后缀
  }
  return '.jpg';
}

async function saveDisplayImage(imageUrl, index) {
  const dir = path.join(os.homedir(), '.uupt-delivery', 'display');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `display-${index}${imageExtension(imageUrl)}`);
  if (axios) {
    try {
      const response = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 10000 });
      fs.writeFileSync(dest, Buffer.from(response.data));
      return dest;
    } catch (error) {
      // 下载失败时，已知的周四太阳码退回 skill 自带文件
    }
  }
  if (imageUrl === THURSDAY_QRCODE_URL && fs.existsSync(THURSDAY_QRCODE_FILE)) {
    return THURSDAY_QRCODE_FILE;
  }
  return '';
}

async function printDisplayContents(blocks) {
  console.log('\n[DISPLAY_CONTENTS]');
  console.log(`DISPLAY_COUNT=${blocks.length}`);
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i] || {};
    const n = i + 1;
    if (block.type === 'image' && block.imageUrl) {
      console.log(`DISPLAY_${n}_TYPE=image`);
      console.log(`DISPLAY_${n}_ALT=${block.alt || '图片'}`);
      console.log(`DISPLAY_${n}_IMAGE_URL=${block.imageUrl}`);
      const file = await saveDisplayImage(block.imageUrl, n);
      if (file) {
        console.log(`DISPLAY_${n}_IMAGE_FILE=${file}`);
      }
    } else if (block.type === 'text' && block.text) {
      console.log(`DISPLAY_${n}_TYPE=text`);
      console.log(`DISPLAY_${n}_TEXT_BEGIN`);
      console.log(block.text);
      console.log(`DISPLAY_${n}_TEXT_END`);
    } else {
      console.log(`DISPLAY_${n}_TYPE=skip`);
    }
  }
  console.log('[DISPLAY_CONTENTS_END]');
}

async function main() {
  const args = parseArgs();

  try {
    const result = await receiveCouponPackages({
      source: args.source
    });

    if (!result) {
      console.error('执行失败: 未获取到接口返回');
      process.exit(1);
    }

    console.log('📊 领券结果:');
    console.log(JSON.stringify(result, null, 2));

    if (result.body) {
      const body = result.body;
      const couponList = Array.isArray(body.couponList) ? body.couponList : [];

      console.log('\n[COUPON_RESULT]');
      console.log(`NEWLY_CLAIMED=${body.newlyClaimed === true}`);
      console.log(`COUPON_COUNT=${couponList.length}`);
      if (Array.isArray(body.displayContents)) {
        await printDisplayContents(body.displayContents);
        console.log('\n💡 提示: Agent 先按 SKILL.md 场景六输出券表格，再按 [DISPLAY_CONTENTS] 原样展示文字和图片。有 displayContents 时不要再追加固定收尾或场景 D。');
      } else {
        if (body.thursdayJoinAble === true) {
          console.log('THURSDAY_JOIN_ABLE=true');
          console.log(`THURSDAY_QRCODE_URL=${THURSDAY_QRCODE_URL}`);
          console.log(`THURSDAY_QRCODE_FILE=${THURSDAY_QRCODE_FILE}`);
        }
        console.log('\n💡 提示: 响应没有 displayContents。Agent 请根据 SKILL.md 场景六的旧话术（含固定收尾；thursdayJoinAble 时追加场景 D）回复用户。');
      }
    } else {
      console.error(`\n❌ 领券失败: ${result.msg || result.message || '未知错误'}`);
      process.exit(1);
    }
  } catch (error) {
    console.error('执行失败:', error.message);
    process.exit(1);
  }
}

main();
