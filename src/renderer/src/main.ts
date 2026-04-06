import { createApp } from 'vue';
import Antd from 'ant-design-vue';
import { createI18n } from 'vue-i18n';
import App from './App.vue';
import { messages } from './i18n';
import 'ant-design-vue/dist/reset.css';
import './styles.css';

async function bootstrap(): Promise<void> {
  const locale = await window.ccSwitch.getLocale();
  const i18n = createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en-US',
    messages
  });

  window.ccSwitch.onLocaleChanged((nextLocale) => {
    i18n.global.locale.value = nextLocale;
  });

  createApp(App).use(i18n).use(Antd).mount('#app');
}

void bootstrap();
