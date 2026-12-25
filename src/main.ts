import './ui/styles.css';
import { GameController } from './game/controller';

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Không tìm thấy phần tử gốc #app để khởi động game.');
}

new GameController(appRoot);
