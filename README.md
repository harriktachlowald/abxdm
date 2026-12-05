# abxdm — Markdown Corpus Catalog

工具化管理与基线编目 `docs/content/raw/` 中的原始 Markdown 语料。项目使用零依赖 TypeScript（Node.js 22 原生运行 `.ts`），提供目录扫描、文件名元数据解析、编码清洗、SHA-256 指纹、确定性分类、清单校验与结构化内容索引能力。

## 目录结构

```text
abxdm/
├── README.md                     # 本使用文档
├── CHANGELOG.md                  # 版本变更记录
├── package.json                  # npm 脚本入口
├── schemas/
│   └── content.schema.json       # 六字段 front-matter JSON Schema（draft 2020-12）
├── scripts/
│   ├── build-catalog.ts          # 生成基线清单 catalog.json 的 CLI
│   └── build-content-index.ts    # 运行内容流水线生成 index.json 的 CLI
├── src/
│   ├── core/
│   │   ├── catalog.ts            # 清单生成、校验与加载
│   │   ├── document.ts           # 文件名解析、元数据与内容指纹
│   │   ├── loader.ts / parser.ts / classifier.ts / index.ts / pipeline.ts
│   │   ├── classification/       # 敏感主题复核标签与风险评分
│   │   ├── index-builder/        # 稳定 ID、冲突消解
│   │   ├── metadata/             # front-matter、slug、日期派生
│   │   └── types.ts              # 流水线输入输出契约
│   ├── utils/
│   │   ├── errors.ts             # 类型化错误与边界校验辅助函数
│   │   ├── fs.ts                 # 路径约束、UTF-8 读取与 JSON 写入
│   │   ├── filename-parser/      # 编码、日期、中文标题规范化
│   │   └── logging/              # 结构化 stderr 诊断
│   ├── tests/ (tests/)
│   │   ├── fixtures/             # 独立确定性测试语料与清单样本
│   │   ├── helpers/              # 临时目录辅助工具
│   │   └── unit/                 # 核心逻辑单元测试
│   └── docs/
│       ├── ARCHITECTURE.md       # 架构与数据流说明
│       ├── API.md                # 模块与 CLI 接口参考
│       ├── CONTENT_GUIDELINES.md # 语料命名、编码与贡献规范
│       └── content/
│           ├── catalog.json      # 语料基线清单
│           ├── index.json        # 结构化内容索引
│           └── raw/              # 原始 Markdown 语料（500 个文件）
```

> 上图中 `tests/`、`docs/` 位于仓库根目录，与 `src/` 平级。

## 环境要求

- Node.js >= 22.0.0（原生支持直接执行 `.ts` 与 `node --test`）
- 无需安装第三方依赖（`npm install` 不是必需步骤）

## 安装与快速开始

仓库自带全部源码与语料，直接克隆即可使用：

```bash
git clone <repository-url> abxdm
cd abxdm
node --version   # 需要 v22.0.0 或更高

# 校验当前清单与运行单元测试
npm run catalog:build
npm run catalog:verify
npm test
```

如需从 npm 脚本运行，所有命令均通过 `package.json` 定义；无需构建产物或编译步骤。

## 常用命令

```bash
# 重新生成基线清单（默认写入 docs/content/catalog.json）
npm run catalog:build

# 生成并校验清单（生成后重新加载并输出文档数）
npm run catalog:verify

# 生成结构化内容索引（load -> parse -> classify -> index）
node scripts/build-content-index.ts --out docs/content/index.json

# 直接调用 CLI（支持自定义路径与紧凑输出）
node scripts/build-catalog.ts --root docs/content/raw --out docs/content/catalog.json
node scripts/build-catalog.ts --compact --help
node scripts/build-content-index.ts --root docs/content/raw --compact

# 运行单元测试 / 带覆盖率运行
npm test
npm run test:coverage
```

两个 CLI 均支持 `--root DIR`、`--out FILE`、`--compact`、`-h/--help`。`--compact` 输出单行紧凑 JSON，默认输出 2 空格缩进的格式化 JSON；未知选项或缺少选项值会触发 `INVALID_ARGUMENT`。

## 完整使用流程

### 1. 编目与校验基线清单

`buildCatalog(corpusRoot, options)` 扫描 `*.md` 文件（忽略其他扩展名），解析文件名元数据，计算 UTF-8 字节数和 SHA-256 内容摘要，并消解重复路径与稳定 ID 冲突。`scripts/build-catalog.ts` 写入前校验一次、写入后重新加载再校验一次，确保落盘文件可被 `loadCatalog` 读取。

```bash
npm run catalog:build
npm run catalog:verify
```

`docs/content/catalog.json` 记录：

- `schemaVersion`：清单格式版本（当前代码为 `2`；仓库内已提交的基线文件为早期 `1` 版本，`npm run catalog:build` 会将其升级为 v2）
- `generatedAt`：生成时间（ISO-8601 字符串或 `null`；库调用默认为 `null`，CLI 写入当前时间）
- `corpusRoot`：语料相对目录
- `count` / `uniqueSha256`：文档总数与唯一内容哈希数
- `publishers` / `years`：去重排序后的来源与年份列表
- `conflicts`：确定性冲突消解记录（重复路径、ID 冲突）
- `documents[]`：每条记录包含 `id`、`filename`、`path`、`publisher`、`year`、`title`、`section`、`hasInvisibleCharacters`、`bytes`、`sha256`

`id` 由原文件名 SHA-256 前 12 位派生，保证在文件名稳定时保持不变；`hasInvisibleCharacters` 标记文件名中是否含 BOM 或零宽字符，便于后续清洗。

## 错误处理

- 缺失语料目录或清单文件抛出 `DocumentNotFoundError` / `CatalogError`（`CATALOG_NOT_FOUND`）
- 路径越界抛出 `CatalogError`（`PATH_ESCAPE`），非法 JSON 抛出 `INVALID_JSON`
- 清单结构与字段类型不匹配抛出 `ValidationError`
- CLI 失败时输出 `[CODE] message` 到 stderr 并设置非零退出码
