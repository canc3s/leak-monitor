# LeakMonitor 前端汉化说明

## 概述

LeakMonitor 前端已完全汉化，支持中英文切换。所有界面文本、按钮、菜单、提示信息等都已翻译为中文，并保留了英文原文支持，用户可在界面右下角（侧边栏底部）通过语言切换器快速切换。

## 项目结构

```
frontend/src/
├── i18n/
│   ├── translations.ts          # 中英文翻译字典（包含所有界面文本）
│   ├── I18nContext.tsx          # 国际化上下文和 Hook（useI18n）
│   ├── LanguageSwitcher.tsx     # 语言切换器组件
├── pages/
│   ├── Dashboard.tsx            # 仪表盘（已汉化）
│   ├── Rules.tsx                # 规则管理（已汉化）
│   ├── Organizations.tsx        # 组织管理（已汉化）
│   ├── Findings.tsx             # 发现（已汉化）
│   ├── Alerts.tsx               # 警报配置（已汉化）
│   ├── Settings.tsx             # 设置（已汉化）
├── components/
│   ├── Sidebar.tsx              # 侧边栏（已汉化，包含语言切换器）
│   ├── MonitorControl.tsx       # 监控控制组件（已汉化）
│   └── 其他组件
└── App.tsx                      # 应用根组件（已包装 I18nProvider）
```

## 使用方式

### 1. 在组件中使用翻译

在任何 React 组件中导入并使用 `useI18n` Hook：

```tsx
import { useI18n } from '../i18n/I18nContext';

const MyComponent: React.FC = () => {
  const { t } = useI18n();

  return (
    <div>
      <h1>{t('dashboardTitle')}</h1>
      <p>{t('realTimeLeakMonitoringOverview')}</p>
      <button>{t('save')}</button>
    </div>
  );
};
```

### 2. 添加新的翻译文本

若需添加新的翻译文本，编辑 `frontend/src/i18n/translations.ts` 文件：

```typescript
export const translations = {
  en: {
    // ... 现有翻译
    myNewKey: 'My New English Text',
  },
  zh: {
    // ... 现有翻译
    myNewKey: '我的新中文文本',
  }
};
```

然后在组件中使用：
```tsx
const { t } = useI18n();
const text = t('myNewKey'); // 返回对应语言的文本
```

### 3. 语言切换

用户可在侧边栏底部看到语言切换器（English / 中文）。点击按钮即可切换语言，选择会自动保存到浏览器的 localStorage 中，下次访问时将保持用户的语言偏好。

```tsx
import { LanguageSwitcher } from '../i18n/LanguageSwitcher';

// 在任何需要语言切换器的地方使用
<LanguageSwitcher />
```

## 已汉化的页面与组件

| 页面/组件 | 状态 | 说明 |
|-----------|------|------|
| Dashboard（仪表盘）| ✅ | 完全汉化，包括标题、统计卡片、图表标签 |
| Rules（规则管理）| ✅ | 完全汉化，包括搜索、同步、创建规则等按钮 |
| Organizations（组织管理）| ✅ | 完全汉化，包括表格列名、模态框 |
| Findings（发现）| ✅ | 完全汉化，包括搜索、过滤、分页 |
| Alerts（警报配置）| ✅ | 完全汉化，包括创建、编辑、测试警报 |
| Settings（设置）| ✅ | 完全汉化，包括 GitHub、GitLab、Telegram 配置 |
| Sidebar（侧边栏）| ✅ | 完全汉化，包含语言切换器 |
| MonitorControl（监控控制）| ✅ | 完全汉化，Start/Stop 按钮 |

## 翻译内容覆盖

已翻译的内容包括：

- **界面标题与描述**：Dashboard、Rules、Organizations、Findings 等页面的标题和描述
- **导航菜单**：侧边栏的所有菜单项（仪表盘、发现、规则、组织、警报、设置）
- **按钮文本**：新建、编辑、删除、保存、取消、同步、测试等
- **表格列名**：规则 ID、严重程度、来源、状态、操作等
- **表单标签**：名称、描述、规则、关键词等
- **提示信息**：成功、失败、加载、无数据等消息
- **状态值**：启用、禁用、运行、停止、新、已确认、已解决等
- **确认对话框**：删除确认、操作确认等

## 浏览器 localStorage

语言偏好存储在 `localStorage.locale` 中，值为 `'en'` 或 `'zh'`。

```javascript
// 检查用户的语言偏好
const locale = localStorage.getItem('locale'); // 返回 'en' 或 'zh'
```

## 自动语言检测

若用户首次访问且未设置语言偏好，应用会根据浏览器语言设置自动选择：
- 如果浏览器语言为中文（`navigator.language` 包含 `'zh'`），默认使用中文
- 否则默认使用英文

## 后续扩展

若需添加更多语言（如日文、俄文等），只需在 `translations.ts` 中添加新的语言对象，并在 `Language` 类型和 `LanguageSwitcher` 组件中更新即可。

```typescript
export const translations = {
  en: { /* ... */ },
  zh: { /* ... */ },
  ja: { /* 日文翻译 */ },
};

export type Language = 'en' | 'zh' | 'ja';
```

## 常见问题

### Q: 如何处理动态生成的文本？
A: 对于需要参数插值的文本，可以在 `useI18n` Hook 中扩展 `t` 函数：

```typescript
const t = (key: string, params?: Record<string, any>): string => {
  let value = translations[locale][key];
  if (params) {
    Object.keys(params).forEach(key => {
      value = value.replace(`{${key}}`, params[key]);
    });
  }
  return value;
};
```

### Q: 样式和布局会因语言而改变吗？
A: 不会。所有样式和布局通过 Tailwind CSS 管理，与语言无关。Tailwind 在 RTL（从右到左）语言上有内置支持。

### Q: 如何在后端 API 调用中使用当前语言？
A: 可以在 API 请求头中传递语言信息：

```typescript
const { locale } = useI18n();
axios.get('/api/data', {
  headers: { 'Accept-Language': locale }
});
```

## 构建与部署

构建项目时无需特殊配置，所有翻译文本都已静态包含在打包后的 JavaScript 文件中：

```bash
npm run build
```

生成的 `dist` 文件夹包含完整的汉化应用。

---

**更新日期**：2025 年 12 月 10 日  
**版本**：1.0（完全汉化版）
