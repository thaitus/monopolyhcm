import { describe, expect, it } from 'vitest';
import { BOARD_TILES, CHANCE_CARDS, FATE_CARDS, GAME_RULES, PROPERTY_GROUPS } from '../src/data';

describe('Dữ liệu bàn cờ và thẻ bài', () => {
  it('có đúng 40 ô theo đúng thứ tự SPEC', () => {
    expect(BOARD_TILES).toHaveLength(40);
    expect(BOARD_TILES[0].name).toBe('Xuất phát');
    expect(BOARD_TILES[1].name).toBe('Củ Chi');
    expect(BOARD_TILES[4].name).toBe('Phí gửi xe');
    expect(BOARD_TILES[5].name).toBe('Bến xe Miền Đông');
    expect(BOARD_TILES[10].name).toBe('Thăm Trạm kẹt xe');
    expect(BOARD_TILES[12].name).toBe('Điện lực');
    expect(BOARD_TILES[15].name).toBe('Bến xe Miền Tây');
    expect(BOARD_TILES[20].name).toBe('Công viên Tao Đàn');
    expect(BOARD_TILES[25].name).toBe('Ga Sài Gòn');
    expect(BOARD_TILES[28].name).toBe('Cấp nước');
    expect(BOARD_TILES[30].name).toBe('Đi vào Trạm kẹt xe');
    expect(BOARD_TILES[34].name).toBe('Chợ Bến Thành');
    expect(BOARD_TILES[35].name).toBe('Sân bay Tân Sơn Nhất');
    expect(BOARD_TILES[38].name).toBe('Thuế nhà giàu');
    expect(BOARD_TILES[39].name).toBe('Nguyễn Huệ');

    BOARD_TILES.forEach((tile, index) => {
      expect(tile.index).toBe(index);
    });
  });

  it('có đúng giá đất, giá xây và tiền thuê cho 8 nhóm N1-N8', () => {
    expect(PROPERTY_GROUPS.N1.price).toBe(60);
    expect(PROPERTY_GROUPS.N1.housePrice).toBe(50);
    expect(PROPERTY_GROUPS.N1.rents).toEqual([4, 20, 60, 150, 280, 400]);

    expect(PROPERTY_GROUPS.N2.rents).toEqual([8, 40, 100, 270, 400, 550]);
    expect(PROPERTY_GROUPS.N3.rents).toEqual([12, 55, 160, 450, 620, 750]);
    expect(PROPERTY_GROUPS.N4.rents).toEqual([15, 70, 200, 550, 750, 950]);
    expect(PROPERTY_GROUPS.N5.rents).toEqual([20, 90, 260, 700, 880, 1050]);
    expect(PROPERTY_GROUPS.N6.rents).toEqual([24, 110, 330, 800, 980, 1150]);
    expect(PROPERTY_GROUPS.N7.rents).toEqual([28, 130, 390, 900, 1100, 1300]);
    expect(PROPERTY_GROUPS.N8.price).toBe(380);
    expect(PROPERTY_GROUPS.N8.housePrice).toBe(200);
    expect(PROPERTY_GROUPS.N8.rents).toEqual([45, 200, 550, 1300, 1600, 1900]);
  });

  it('có đúng giới hạn ngân hàng 32 nhà và 12 cao ốc', () => {
    expect(GAME_RULES.bankHouses).toBe(32);
    expect(GAME_RULES.bankHotels).toBe(12);
    expect(GAME_RULES.startingCash).toBe(1500);
    expect(GAME_RULES.passGoBonus).toBe(200);
  });

  it('có đúng 16 thẻ Cơ hội và 16 thẻ Khí vận (mỗi bộ có 1 thẻ thoát kẹt xe)', () => {
    expect(CHANCE_CARDS).toHaveLength(16);
    expect(FATE_CARDS).toHaveLength(16);

    const chanceIds = new Set(CHANCE_CARDS.map((c) => c.id));
    const fateIds = new Set(FATE_CARDS.map((c) => c.id));
    expect(chanceIds.size).toBe(16);
    expect(fateIds.size).toBe(16);

    expect(CHANCE_CARDS.filter((c) => c.effect.type === 'jail_free_card')).toHaveLength(1);
    expect(FATE_CARDS.filter((c) => c.effect.type === 'jail_free_card')).toHaveLength(1);

    const allText = [...CHANCE_CARDS, ...FATE_CARDS, ...BOARD_TILES]
      .map((item) => JSON.stringify(item).toLowerCase())
      .join(' ');
    expect(allText).not.toContain('monopoly');
  });
});
