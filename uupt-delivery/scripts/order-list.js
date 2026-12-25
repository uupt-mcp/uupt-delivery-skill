#!/usr/bin/env node

/**
 * 查询订单列表脚本
 * 用法: node order-list.js --pageIndex="1" [--selectType="1|4"] [--selectNote="..."] [--queryYear="..."] [--yearPageIndex="..."]
 */

const { orderList } = require('../index');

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

async function main() {
  const args = parseArgs();

  if (!args.pageIndex) {
    console.log(`
📋 查询订单列表

用法:
  node order-list.js --pageIndex="1"
  node order-list.js --pageIndex="1" --selectType="1" --selectNote="13800138000"
  node order-list.js --pageIndex="2" --selectType="1" --selectNote="13800138000" --queryYear="2026" --yearPageIndex="2"

参数:
  --pageIndex      累计页码（必填，首次查询传1，翻页传上次返回的nextPageIndex，跨年不重置）
  --selectType     搜索类型（可选）：1=收件人电话，4=收货地址
  --selectNote     搜索内容（可选）：类型1传收件人完整电话号码或连续数字片段，类型4传收货地址
  --queryYear      查询年份（可选，首次查询省略，翻页时传上次返回的nextQueryYear）
  --yearPageIndex  年内页码（可选，首次查询省略，翻页时传上次返回的nextYearPageIndex）
`);
    process.exit(1);
  }

  try {
    const result = await orderList({
      pageIndex: args.pageIndex,
      selectType: args.selectType,
      selectNote: args.selectNote,
      queryYear: args.queryYear,
      yearPageIndex: args.yearPageIndex
    });

    if (!result) {
      console.error('查询订单列表失败: 未获取到接口返回');
      process.exit(1);
    }

    console.log('📊 订单列表结果:');
    console.log(JSON.stringify(result, null, 2));

    const body = result.body;
    if (body && (body.displayTitle || body.displayTable || body.pageHint)) {
      console.log('\n📋 订单列表:');
      if (body.displayTitle) console.log(body.displayTitle);
      if (body.displayTable) console.log(body.displayTable);
      if (body.pageHint) console.log(body.pageHint);
    } else if (result.code !== undefined && String(result.code) !== '1') {
      console.error(`\n❌ 查询订单列表失败: ${result.msg || result.message || '未知错误'}`);
      process.exit(1);
    }
  } catch (error) {
    console.error('执行失败:', error.message);
    process.exit(1);
  }
}

main();
