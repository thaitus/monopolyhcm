import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './ui/styles.css';
import { GameController } from './game/controller';

async function waitForGameFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return;
  }
  const fontLoads = [
    document.fonts.load('700 24px "Baloo 2"'),
    document.fonts.load('800 28px "Baloo 2"'),
    document.fonts.load('500 15px "Be Vietnam Pro"'),
    document.fonts.load('600 15px "Be Vietnam Pro"'),
    document.fonts.load('700 14px "Be Vietnam Pro"'),
    document.fonts.ready,
  ];
  await Promise.race([
    Promise.allSettled(fontLoads),
    new Promise((resolve) => window.setTimeout(resolve, 2500)),
  ]);
}

async function bootstrap(): Promise<void> {
  const appRoot = document.getElementById('app');
  if (!appRoot) {
    throw new Error('Không tìm thấy phần tử gốc #app để khởi động game.');
  }
  await waitForGameFonts();
  new GameController(appRoot);
}

void bootstrap();
