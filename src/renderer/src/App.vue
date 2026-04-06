<script setup lang="ts">
import {
  ApiOutlined,
  CheckCircleFilled,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  GlobalOutlined,
  PlusOutlined,
  SyncOutlined
} from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Card,
  ConfigProvider,
  Drawer,
  Empty,
  Input,
  Modal,
  Segmented,
  Select,
  Tag
} from 'ant-design-vue';
import enUS from 'ant-design-vue/es/locale/en_US';
import zhCN from 'ant-design-vue/es/locale/zh_CN';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  DashboardSnapshot,
  ExternalConfigTargets,
  ProviderKind,
  ProviderProfileInput,
  ProviderProfileSummary
} from '@shared/domain';
import {
  buildDefaultProviderConfigText,
  getDefaultProviderBaseUrl,
  getProviderConfigFormat
} from '@shared/provider-config';
import { getFieldErrors, providerProfileInputSchema } from '@shared/schemas';

type BannerTone = 'success' | 'error' | 'info';
type ProviderFilter = 'all' | ProviderKind;

const defaultBaseUrls: Record<ProviderKind, string> = {
  claude: getDefaultProviderBaseUrl('claude'),
  codex: getDefaultProviderBaseUrl('codex')
};

const emptyTargets: ExternalConfigTargets = {
  codex: {
    rootDir: '',
    authFile: '',
    configFile: ''
  },
  claude: {
    rootDir: '',
    settingsFile: ''
  }
};

const dashboard = ref<DashboardSnapshot>({
  profiles: [],
  activeProfileId: null,
  lastSwitchResult: null,
  effectiveConfigPath: '',
  providerTargets: emptyTargets
});
const isReady = ref(false);
const isWorking = ref(false);
const drawerOpen = ref(false);
const busyProfileId = ref<string | null>(null);
const selectedProfileId = ref<string | null>(null);
const providerFilter = ref<ProviderFilter>('all');
const banner = ref<{ tone: BannerTone; text: string } | null>(null);
const fieldErrors = reactive<Record<string, string>>({});
const form = reactive<ProviderProfileInput>({
  id: undefined,
  displayName: '',
  provider: 'claude',
  apiBaseUrl: defaultBaseUrls.claude,
  apiKey: '',
  providerConfigText: buildDefaultProviderConfigText('claude', defaultBaseUrls.claude)
});

const { t, locale } = useI18n();

const profiles = computed(() => dashboard.value.profiles);
const hasProfiles = computed(() => profiles.value.length > 0);
const claudeCount = computed(() =>
  profiles.value.filter((profile) => profile.provider === 'claude').length
);
const codexCount = computed(() =>
  profiles.value.filter((profile) => profile.provider === 'codex').length
);
const filteredProfiles = computed(() => {
  if (providerFilter.value === 'all') {
    return profiles.value;
  }

  return profiles.value.filter((profile) => profile.provider === providerFilter.value);
});
const activeProfile = computed(
  () => profiles.value.find((profile) => profile.id === dashboard.value.activeProfileId) ?? null
);
const selectedProfile = computed(
  () => profiles.value.find((profile) => profile.id === selectedProfileId.value) ?? null
);
const formMode = computed(() => (form.id ? 'edit' : 'create'));
const antLocale = computed(() => (locale.value === 'zh-CN' ? zhCN : enUS));
const providerConfigTitle = computed(() =>
  form.provider === 'claude' ? t('form.claudeJson') : t('form.codexToml')
);
const providerConfigHelp = computed(() =>
  form.provider === 'claude' ? t('form.claudeJsonHelp') : t('form.codexTomlHelp')
);
const providerConfigFormat = computed(() => getProviderConfigFormat(form.provider).toUpperCase());
const importButtonLabel = computed(() =>
  hasProfiles.value ? t('shell.importMissingProfiles') : t('shell.importProfiles')
);
const providerFilterOptions = computed(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('common.claude'), value: 'claude' },
  { label: t('common.codex'), value: 'codex' }
]);
const targetCards = computed(() => [
  {
    key: 'claude-root',
    title: t('targets.claudeRoot'),
    path: dashboard.value.providerTargets.claude.rootDir
  },
  {
    key: 'claude-settings',
    title: t('targets.claudeSettings'),
    path: dashboard.value.providerTargets.claude.settingsFile
  },
  {
    key: 'codex-root',
    title: t('targets.codexRoot'),
    path: dashboard.value.providerTargets.codex.rootDir
  },
  {
    key: 'codex-auth',
    title: t('targets.codexAuth'),
    path: dashboard.value.providerTargets.codex.authFile
  },
  {
    key: 'codex-config',
    title: t('targets.codexConfig'),
    path: dashboard.value.providerTargets.codex.configFile
  }
]);
const statusLabel = computed(() => {
  const status = dashboard.value.lastSwitchResult?.status;

  if (!status) {
    return t('common.idle');
  }

  return status === 'failure' ? t('common.failed') : t('common.success');
});
const activeSummary = computed(() => {
  if (!activeProfile.value) {
    return t('cards.noActive');
  }

  return t('cards.activeSummary', {
    provider: providerLabel(activeProfile.value.provider),
    name: activeProfile.value.displayName
  });
});
const summaryCards = computed(() => [
  {
    key: 'total',
    label: t('cards.totalProfiles'),
    value: String(profiles.value.length),
    hint: `${t('common.claude')} ${claudeCount.value} / ${t('common.codex')} ${codexCount.value}`
  },
  {
    key: 'active',
    label: t('cards.activeNow'),
    value: activeProfile.value ? providerLabel(activeProfile.value.provider) : t('common.idle'),
    hint: activeProfile.value?.displayName ?? t('cards.ready')
  },
  {
    key: 'status',
    label: t('cards.syncStatus'),
    value: statusLabel.value,
    hint: dashboard.value.lastSwitchResult?.message ?? t('cards.noSwitchYet')
  }
]);
const theme = {
  token: {
    colorPrimary: '#1677ff',
    colorSuccess: '#22c55e',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    colorBgLayout: 'transparent',
    colorTextBase: '#0f172a',
    borderRadius: 18,
    fontFamily: 'Segoe UI Variable Display, PingFang SC, Microsoft YaHei UI, sans-serif'
  }
};

onMounted(async () => {
  await refreshDashboard();
});

watch(
  () => form.provider,
  (nextProvider, previousProvider) => {
    const previousDefault = defaultBaseUrls[previousProvider];

    if (!form.apiBaseUrl || form.apiBaseUrl === previousDefault) {
      form.apiBaseUrl = defaultBaseUrls[nextProvider];
    }

    form.providerConfigText = buildDefaultProviderConfigText(nextProvider, form.apiBaseUrl);
  }
);

watch(
  () => form.apiBaseUrl,
  (nextApiBaseUrl, previousApiBaseUrl) => {
    const previousTemplate = buildDefaultProviderConfigText(
      form.provider,
      previousApiBaseUrl || defaultBaseUrls[form.provider]
    );

    if (!form.providerConfigText || form.providerConfigText === previousTemplate) {
      form.providerConfigText = buildDefaultProviderConfigText(
        form.provider,
        nextApiBaseUrl || defaultBaseUrls[form.provider]
      );
    }
  }
);

async function refreshDashboard(): Promise<void> {
  isWorking.value = true;

  try {
    const [profilesResult, stateResult] = await Promise.all([
      window.ccSwitch.listProfiles(),
      window.ccSwitch.getAppState()
    ]);

    dashboard.value = {
      profiles: profilesResult,
      ...stateResult
    };
    isReady.value = true;

    if (selectedProfileId.value) {
      const selected = profilesResult.find((profile) => profile.id === selectedProfileId.value);

      if (!selected) {
        resetForm();
      }
    }
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error, t('actions.refreshError'))
    };
  } finally {
    isWorking.value = false;
  }
}

function openCreateDrawer(): void {
  resetForm(providerFilter.value !== 'all' ? providerFilter.value : 'claude');
  drawerOpen.value = true;
}

function resetForm(provider: ProviderKind = 'claude'): void {
  selectedProfileId.value = null;
  form.id = undefined;
  form.displayName = '';
  form.provider = provider;
  form.apiBaseUrl = defaultBaseUrls[provider];
  form.apiKey = '';
  form.providerConfigText = buildDefaultProviderConfigText(provider, defaultBaseUrls[provider]);
  clearFieldErrors();
}

async function openEditDrawer(profile: ProviderProfileSummary): Promise<void> {
  selectedProfileId.value = profile.id;
  clearFieldErrors();
  isWorking.value = true;

  try {
    const draft = await window.ccSwitch.getProfileDraft({
      profileId: profile.id
    });

    form.id = draft.id;
    form.displayName = draft.displayName;
    form.provider = draft.provider;
    form.apiBaseUrl = draft.apiBaseUrl;
    form.apiKey = draft.apiKey;
    form.providerConfigText = draft.providerConfigText;
    drawerOpen.value = true;
    banner.value = {
      tone: 'info',
      text: t('form.tip')
    };
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error)
    };
  } finally {
    isWorking.value = false;
  }
}

async function saveProfile(): Promise<void> {
  clearFieldErrors();
  const wasEditing = Boolean(form.id);
  const parsed = providerProfileInputSchema.safeParse({
    ...form
  });

  if (!parsed.success) {
    Object.assign(fieldErrors, getFieldErrors(parsed.error));
    banner.value = {
      tone: 'error',
      text: toErrorMessage(parsed.error, t('form.validationError'))
    };
    return;
  }

  isWorking.value = true;

  try {
    const snapshot = await window.ccSwitch.saveProfile({
      ...form
    });

    syncSnapshot(snapshot);

    const savedProfile =
      snapshot.profiles.find((profile) => profile.id === form.id) ??
      snapshot.profiles.find(
        (profile) =>
          profile.displayName === form.displayName.trim() && profile.provider === form.provider
      );

    if (savedProfile) {
      await openEditDrawer(savedProfile);
    } else {
      resetForm(form.provider);
    }

    banner.value = {
      tone: 'success',
      text: wasEditing ? t('actions.updated') : t('actions.created')
    };
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error)
    };
  } finally {
    isWorking.value = false;
  }
}

async function importLocalProfiles(): Promise<void> {
  isWorking.value = true;

  try {
    const snapshot = await window.ccSwitch.importLocalProfiles();
    syncSnapshot(snapshot);
    banner.value = {
      tone: 'success',
      text: t('actions.imported')
    };
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error)
    };
  } finally {
    isWorking.value = false;
  }
}

async function deleteSelectedProfile(): Promise<void> {
  if (!form.id) {
    return;
  }

  const current = profiles.value.find((profile) => profile.id === form.id);

  if (!current) {
    return;
  }

  const confirmed = await confirmDelete();

  if (!confirmed) {
    return;
  }

  isWorking.value = true;
  busyProfileId.value = current.id;

  try {
    const snapshot = await window.ccSwitch.deleteProfile({
      profileId: current.id
    });

    syncSnapshot(snapshot);
    resetForm();
    drawerOpen.value = false;
    banner.value = {
      tone: 'success',
      text: t('actions.deleted')
    };
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error)
    };
  } finally {
    isWorking.value = false;
    busyProfileId.value = null;
  }
}

async function activateProfile(profileId: string): Promise<void> {
  isWorking.value = true;
  busyProfileId.value = profileId;

  try {
    const snapshot = await window.ccSwitch.activateProfile({
      profileId
    });

    syncSnapshot(snapshot);
    banner.value = {
      tone: 'success',
      text: snapshot.lastSwitchResult?.message ?? t('actions.activateSuccess')
    };
  } catch (error) {
    banner.value = {
      tone: 'error',
      text: toErrorMessage(error)
    };
    await refreshDashboard();
  } finally {
    isWorking.value = false;
    busyProfileId.value = null;
  }
}

function syncSnapshot(snapshot: DashboardSnapshot): void {
  dashboard.value = snapshot;

  if (selectedProfileId.value) {
    const selected = snapshot.profiles.find((profile) => profile.id === selectedProfileId.value);

    if (!selected) {
      resetForm();
    }
  }
}

function formatTimestamp(value: string | undefined): string {
  if (!value) {
    return '--';
  }

  return new Intl.DateTimeFormat(locale.value === 'zh-CN' ? 'zh-CN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function providerLabel(provider: ProviderKind): string {
  return provider === 'claude' ? t('common.claude') : t('common.codex');
}

function providerInitial(profile: ProviderProfileSummary): string {
  return profile.displayName.slice(0, 1).toUpperCase() || providerLabel(profile.provider).slice(0, 1);
}

function bannerType(tone: BannerTone): 'success' | 'error' | 'info' {
  return tone;
}

function clearFieldErrors(): void {
  for (const key of Object.keys(fieldErrors)) {
    delete fieldErrors[key];
  }
}

async function confirmDelete(): Promise<boolean> {
  return new Promise((resolve) => {
    Modal.confirm({
      title: t('form.confirmDeleteTitle'),
      content: t('form.confirmDeleteText'),
      okText: t('common.delete'),
      cancelText: t('common.cancel'),
      okButtonProps: {
        danger: true
      },
      onOk: () => resolve(true),
      onCancel: () => resolve(false)
    });
  });
}

function toErrorMessage(error: unknown, fallback?: string): string {
  if (error instanceof Error) {
    if (error.message.includes('No missing local Claude or Codex configuration')) {
      return t('actions.importUnavailable');
    }

    if (error.message.includes('No local Claude configuration')) {
      return t('actions.importClaudeUnavailable');
    }

    if (error.message.includes('No local Codex configuration')) {
      return t('actions.importCodexUnavailable');
    }

    return error.message;
  }

  if (typeof error === 'object' && error && 'issues' in error) {
    const firstIssue = (error as { issues?: Array<{ message?: string }> }).issues?.[0]?.message;
    return firstIssue ?? fallback ?? 'Unexpected error';
  }

  if (typeof error === 'string') {
    return error;
  }

  return fallback ?? 'Unexpected error';
}
</script>

<template>
  <ConfigProvider :locale="antLocale" :theme="theme">
    <main class="min-h-screen px-4 py-5 md:px-7">
      <div class="mx-auto flex max-w-[1480px] flex-col gap-5">
        <header
          class="cc-glass rounded-[30px] border border-white/70 px-5 py-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] md:px-7"
        >
          <div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div class="flex items-center gap-4">
              <div
                class="flex h-14 w-14 items-center justify-center rounded-[20px] bg-gradient-to-br from-blue-500 to-cyan-400 text-xl font-semibold text-white shadow-lg shadow-blue-200/70"
              >
                CC
              </div>
              <div>
                <p class="m-0 text-[15px] font-semibold text-blue-500">{{ t('common.appName') }}</p>
                <h1 class="m-0 text-[24px] font-semibold tracking-tight text-slate-900">
                  {{ t('shell.title') }}
                </h1>
                <p class="m-0 mt-1 max-w-3xl text-[14px] text-slate-500">
                  {{ t('shell.subtitle') }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <Segmented
                :value="providerFilter"
                :options="providerFilterOptions"
                size="large"
                @update:value="providerFilter = ($event as ProviderFilter)"
              />
              <Button
                size="large"
                class="!h-12 !rounded-2xl"
                :loading="isWorking"
                @click="importLocalProfiles"
              >
                <template #icon>
                  <DownloadOutlined />
                </template>
                {{ importButtonLabel }}
              </Button>
              <Button
                type="primary"
                size="large"
                class="!h-12 !rounded-2xl !shadow-lg !shadow-blue-200/70"
                @click="openCreateDrawer"
              >
                <template #icon>
                  <PlusOutlined />
                </template>
                {{ t('shell.createProfile') }}
              </Button>
            </div>
          </div>
        </header>

        <section class="grid gap-4 md:grid-cols-3">
          <Card
            v-for="item in summaryCards"
            :key="item.key"
            :bordered="false"
            class="cc-glass rounded-[26px] !shadow-[0_14px_36px_rgba(15,23,42,0.06)]"
            :body-style="{ padding: '18px' }"
          >
            <p class="m-0 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              {{ item.label }}
            </p>
            <p class="m-0 mt-3 text-[26px] font-semibold tracking-tight text-slate-900">
              {{ item.value }}
            </p>
            <p class="m-0 mt-2 text-sm text-slate-500">
              {{ item.hint }}
            </p>
          </Card>
        </section>

        <Alert
          v-if="banner"
          show-icon
          :type="bannerType(banner.tone)"
          :message="banner.text"
          class="!rounded-2xl !border-0 !shadow-sm"
        />

        <section class="grid gap-5 xl:grid-cols-[minmax(0,1.18fr)_420px]">
          <Card
            :bordered="false"
            class="cc-glass rounded-[30px] !shadow-[0_18px_50px_rgba(15,23,42,0.08)]"
            :body-style="{ padding: '20px' }"
          >
            <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p class="m-0 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
                  {{ t('cards.profiles') }}
                </p>
                <h2 class="m-0 mt-1 text-2xl font-semibold text-slate-900">
                  {{ filteredProfiles.length }}
                </h2>
                <p class="m-0 mt-2 text-sm text-slate-500">
                  {{ t('cards.inactiveHint') }}
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <Tag class="!rounded-full !px-4 !py-1 !text-[13px]">
                  {{ providerFilter === 'all' ? t('filters.allProviders') : providerLabel(providerFilter) }}
                </Tag>
                <Tag color="blue" class="!rounded-full !px-4 !py-1 !text-[13px]">
                  {{ t('common.claude') }} {{ claudeCount }}
                </Tag>
                <Tag color="cyan" class="!rounded-full !px-4 !py-1 !text-[13px]">
                  {{ t('common.codex') }} {{ codexCount }}
                </Tag>
              </div>
            </div>

            <div
              v-if="!isReady"
              class="flex min-h-[320px] items-center justify-center rounded-[26px] border border-dashed border-slate-200 bg-white/70"
            >
              <span class="text-sm text-slate-500">{{ t('common.loading') }}</span>
            </div>

            <div
              v-else-if="filteredProfiles.length === 0"
              class="rounded-[26px] border border-dashed border-slate-200 bg-white/70 px-6 py-16"
            >
              <Empty :description="t('cards.empty')" />
              <div class="mt-4 flex justify-center">
                <Button size="large" class="!rounded-2xl" :loading="isWorking" @click="importLocalProfiles">
                  <template #icon>
                    <DownloadOutlined />
                  </template>
                  {{ importButtonLabel }}
                </Button>
              </div>
            </div>

            <div v-else class="cc-scrollbar flex max-h-[calc(100vh-250px)] flex-col gap-4 overflow-auto pr-1">
              <article
                v-for="profile in filteredProfiles"
                :key="profile.id"
                class="cursor-pointer rounded-[28px] border bg-white p-5 transition duration-150 hover:-translate-y-0.5"
                :class="[
                  profile.isActive
                    ? 'border-blue-400/70 shadow-[0_18px_50px_rgba(59,130,246,0.14)]'
                    : 'border-slate-200/90 shadow-[0_12px_36px_rgba(15,23,42,0.04)]',
                  selectedProfileId === profile.id ? 'ring-2 ring-blue-200' : ''
                ]"
                @click="openEditDrawer(profile)"
              >
                <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div class="flex min-w-0 items-center gap-4">
                    <div
                      class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-lg font-semibold text-slate-600"
                    >
                      {{ providerInitial(profile) }}
                    </div>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="m-0 text-[22px] font-semibold text-slate-900">
                          {{ profile.displayName }}
                        </h3>
                        <Tag color="blue" class="!rounded-full">
                          {{ providerLabel(profile.provider) }}
                        </Tag>
                        <Tag v-if="profile.isActive" color="success" class="!rounded-full">
                          {{ t('common.active') }}
                        </Tag>
                      </div>
                      <p class="m-0 mt-2 break-all text-[17px] text-blue-500">
                        {{ profile.apiBaseUrl }}
                      </p>
                      <p class="m-0 mt-2 text-sm text-slate-400">
                        {{ formatTimestamp(profile.updatedAt) }}
                      </p>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 lg:justify-end">
                    <Button size="large" class="!rounded-2xl" @click.stop="openEditDrawer(profile)">
                      <template #icon>
                        <EditOutlined />
                      </template>
                      {{ t('common.edit') }}
                    </Button>
                    <Button
                      type="primary"
                      size="large"
                      class="!rounded-2xl"
                      :disabled="profile.isActive || isWorking"
                      @click.stop="activateProfile(profile.id)"
                    >
                      <template #icon>
                        <SyncOutlined />
                      </template>
                      {{
                        busyProfileId === profile.id ? `${t('common.loading')}...` : t('common.activate')
                      }}
                    </Button>
                  </div>
                </div>
              </article>
            </div>
          </Card>

          <div class="grid gap-5">
            <Card
              :bordered="false"
              class="cc-glass rounded-[30px] !shadow-[0_18px_50px_rgba(15,23,42,0.08)]"
              :body-style="{ padding: '22px' }"
            >
              <div class="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p class="m-0 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
                    {{ t('cards.runtime') }}
                  </p>
                  <h2 class="m-0 mt-1 text-[22px] font-semibold text-slate-900">
                    {{ activeProfile?.displayName ?? t('cards.noActive') }}
                  </h2>
                </div>
                <CheckCircleFilled class="text-[24px] text-emerald-500" />
              </div>

              <div class="grid gap-4">
                <div class="rounded-[24px] bg-slate-50 p-4">
                  <p class="m-0 text-xs uppercase tracking-[0.18em] text-slate-400">
                    {{ t('cards.activeProfile') }}
                  </p>
                  <p class="m-0 mt-2 text-base font-medium text-slate-900">
                    {{ activeSummary }}
                  </p>
                </div>

                <div class="grid gap-3 md:grid-cols-2">
                  <div class="rounded-[22px] border border-slate-200 bg-white px-4 py-3">
                    <p class="m-0 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {{ t('cards.lastSwitch') }}
                    </p>
                    <p class="m-0 mt-2 text-[15px] font-medium text-slate-900">
                      {{
                        dashboard.lastSwitchResult
                          ? formatTimestamp(dashboard.lastSwitchResult.timestamp)
                          : t('cards.noSwitchYet')
                      }}
                    </p>
                  </div>
                  <div class="rounded-[22px] border border-slate-200 bg-white px-4 py-3">
                    <p class="m-0 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {{ t('cards.syncStatus') }}
                    </p>
                    <p class="m-0 mt-2 text-[15px] font-medium text-slate-900">
                      {{ statusLabel }}
                    </p>
                  </div>
                </div>

                <Alert
                  v-if="dashboard.lastSwitchResult?.message"
                  show-icon
                  :type="dashboard.lastSwitchResult.status === 'failure' ? 'error' : 'success'"
                  :message="dashboard.lastSwitchResult.message"
                  class="!rounded-2xl"
                />

                <div class="rounded-[24px] border border-dashed border-slate-200 bg-white px-4 py-3">
                  <p class="m-0 text-xs uppercase tracking-[0.18em] text-slate-400">
                    {{ t('cards.effectiveConfig') }}
                  </p>
                  <p class="m-0 mt-2 break-all font-mono text-[13px] text-slate-600">
                    {{ dashboard.effectiveConfigPath || '--' }}
                  </p>
                </div>
              </div>
            </Card>

            <Card
              :bordered="false"
              class="cc-glass rounded-[30px] !shadow-[0_18px_50px_rgba(15,23,42,0.08)]"
              :body-style="{ padding: '22px' }"
            >
              <div class="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p class="m-0 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
                    {{ t('cards.targets') }}
                  </p>
                  <h2 class="m-0 mt-1 text-[22px] font-semibold text-slate-900">
                    {{ t('shell.paths') }}
                  </h2>
                </div>
                <GlobalOutlined class="text-[22px] text-slate-400" />
              </div>

              <div class="grid gap-3">
                <div
                  v-for="target in targetCards"
                  :key="target.key"
                  class="rounded-[22px] border border-slate-200 bg-white px-4 py-3"
                >
                  <p class="m-0 text-sm font-medium text-slate-900">{{ target.title }}</p>
                  <p class="m-0 mt-2 break-all font-mono text-[13px] text-slate-500">
                    {{ target.path || '--' }}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>
      </div>

      <Drawer
        :open="drawerOpen"
        width="min(760px, 96vw)"
        :title="formMode === 'edit' ? t('form.editTitle') : t('form.createTitle')"
        @close="drawerOpen = false"
      >
        <div class="flex h-full flex-col gap-5">
          <Alert show-icon type="info" :message="t('form.tip')" class="!rounded-2xl" />

          <Card
            v-if="selectedProfile"
            :bordered="false"
            class="rounded-[24px] !bg-slate-50"
            :body-style="{ padding: '16px' }"
          >
            <div class="flex items-center gap-3">
              <ApiOutlined class="text-[22px] text-blue-500" />
              <div>
                <p class="m-0 text-xs uppercase tracking-[0.18em] text-slate-400">
                  {{ t('cards.selected') }}
                </p>
                <p class="m-0 mt-1 text-base font-semibold text-slate-900">
                  {{ selectedProfile.displayName }}
                </p>
              </div>
            </div>
          </Card>

          <div class="grid gap-4">
            <label class="grid gap-2">
              <span class="text-sm font-medium text-slate-700">{{ t('form.displayName') }}</span>
              <Input
                v-model:value="form.displayName"
                size="large"
                :placeholder="t('form.placeholderName')"
                class="!rounded-2xl"
              />
              <span v-if="fieldErrors.displayName" class="text-sm text-red-500">
                {{ fieldErrors.displayName }}
              </span>
            </label>

            <label class="grid gap-2">
              <span class="text-sm font-medium text-slate-700">{{ t('form.provider') }}</span>
              <Select
                v-model:value="form.provider"
                size="large"
                class="!rounded-2xl"
                :options="[
                  { label: t('common.claude'), value: 'claude' },
                  { label: t('common.codex'), value: 'codex' }
                ]"
              />
              <span v-if="fieldErrors.provider" class="text-sm text-red-500">
                {{ fieldErrors.provider }}
              </span>
            </label>

            <label class="grid gap-2">
              <span class="text-sm font-medium text-slate-700">{{ t('form.apiBaseUrl') }}</span>
              <Input
                v-model:value="form.apiBaseUrl"
                size="large"
                :placeholder="t('form.placeholderUrl')"
                class="!rounded-2xl"
              />
              <span v-if="fieldErrors.apiBaseUrl" class="text-sm text-red-500">
                {{ fieldErrors.apiBaseUrl }}
              </span>
            </label>

            <label class="grid gap-2">
              <span class="text-sm font-medium text-slate-700">{{ t('form.apiKey') }}</span>
              <Input
                v-model:value="form.apiKey"
                size="large"
                :placeholder="t('form.placeholderKey')"
                class="!rounded-2xl"
              />
              <span class="text-sm text-slate-400">{{ t('form.helper') }}</span>
              <span v-if="fieldErrors.apiKey" class="text-sm text-red-500">
                {{ fieldErrors.apiKey }}
              </span>
            </label>

            <label class="grid gap-2">
              <div class="flex items-center justify-between gap-3">
                <span class="text-sm font-medium text-slate-700">{{ providerConfigTitle }}</span>
                <Tag color="blue" class="!rounded-full !px-4 !py-1 !text-[12px]">
                  {{ providerConfigFormat }}
                </Tag>
              </div>
              <Input.TextArea
                v-model:value="form.providerConfigText"
                :rows="15"
                class="!rounded-2xl !font-mono !text-[13px]"
                spellcheck="false"
              />
              <span class="text-sm text-slate-400">{{ providerConfigHelp }}</span>
              <span v-if="fieldErrors.providerConfigText" class="text-sm text-red-500">
                {{ fieldErrors.providerConfigText }}
              </span>
            </label>

            <Alert
              show-icon
              type="info"
              :message="t('form.configSyncHint')"
              class="!rounded-2xl"
            />

            <Alert
              show-icon
              type="warning"
              :message="t('form.targetHint')"
              class="!rounded-2xl"
            />

            <span
              v-if="fieldErrors.form"
              class="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-500"
            >
              {{ fieldErrors.form }}
            </span>
          </div>

          <div class="mt-auto flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
            <Button
              type="primary"
              size="large"
              class="!rounded-2xl"
              :loading="isWorking"
              @click="saveProfile"
            >
              {{ formMode === 'edit' ? t('common.save') : t('common.create') }}
            </Button>
            <Button size="large" class="!rounded-2xl" @click="resetForm(form.provider)">
              {{ t('form.resetToNew') }}
            </Button>
            <Button
              v-if="form.id"
              danger
              size="large"
              class="!rounded-2xl"
              :disabled="activeProfile?.id === form.id || isWorking"
              @click="deleteSelectedProfile"
            >
              <template #icon>
                <DeleteOutlined />
              </template>
              {{ t('common.delete') }}
            </Button>
          </div>
        </div>
      </Drawer>
    </main>
  </ConfigProvider>
</template>
