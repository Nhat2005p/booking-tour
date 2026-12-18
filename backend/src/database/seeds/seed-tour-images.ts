import { DataSource } from 'typeorm';
import { AttachableType } from '../../common/constants/enums';
import { Attachment, Tour } from '../entities';

interface SeedPhoto {
  fileName: string;
  url: string;
  fileSize: number;
}

const P = {
  phuQuoc: {
    fileName: 'phu-quoc-bien-xanh.jpg',
    url: 'https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?w=1200&q=85&fm=jpg',
    fileSize: 301000,
  },
  haLong: {
    fileName: 'vinh-ha-long.jpg',
    url: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=85&fm=jpg',
    fileSize: 208000,
  },
  sapa: {
    fileName: 'sapa-ruong-bac-thang.jpg',
    url: 'https://images.unsplash.com/photo-1570366583862-f91883984fde?w=1200&q=85&fm=jpg',
    fileSize: 411000,
  },
  hoiAn: {
    fileName: 'hoi-an-pho-co.jpg',
    url: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1200&q=85&fm=jpg',
    fileSize: 217000,
  },
  daLat: {
    fileName: 'da-lat-doi-thong.jpg',
    url: 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=1200&q=85&fm=jpg',
    fileSize: 182000,
  },
  nhaTrang: {
    fileName: 'nha-trang-bai-bien.jpg',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=85&fm=jpg',
    fileSize: 145000,
  },
  ninhBinh: {
    fileName: 'ninh-binh-trang-an.jpg',
    url: 'https://images.unsplash.com/photo-1557750255-c76072a7aad1?w=1200&q=85&fm=jpg',
    fileSize: 245000,
  },
  bienNhietDoi: {
    fileName: 'bien-nhiet-doi.jpg',
    url: 'https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=1200&q=85&fm=jpg',
    fileSize: 224000,
  },
  resortHoBoi: {
    fileName: 'resort-ho-boi.jpg',
    url: 'https://images.unsplash.com/photo-1540541338287-41700207dee6?w=1200&q=85&fm=jpg',
    fileSize: 256000,
  },
  duThuyen: {
    fileName: 'du-thuyen-vinh.jpg',
    url: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=1200&q=85&fm=jpg',
    fileSize: 238000,
  },
  trekking: {
    fileName: 'trekking-nui-cao.jpg',
    url: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=1200&q=85&fm=jpg',
    fileSize: 295000,
  },
  camTrai: {
    fileName: 'cam-trai-san-may.jpg',
    url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=1200&q=85&fm=jpg',
    fileSize: 268000,
  },
  thacNuoc: {
    fileName: 'thac-nuoc-rung-xanh.jpg',
    url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=1200&q=85&fm=jpg',
    fileSize: 312000,
  },
  chuaTamLinh: {
    fileName: 'chua-tam-linh.jpg',
    url: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=1200&q=85&fm=jpg',
    fileSize: 248000,
  },
  lanSanHo: {
    fileName: 'lan-ngam-san-ho.jpg',
    url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1200&q=85&fm=jpg',
    fileSize: 274000,
  },
  kayak: {
    fileName: 'cheo-kayak-vinh.jpg',
    url: 'https://images.unsplash.com/photo-1472745942893-4b9f730c7668?w=1200&q=85&fm=jpg',
    fileSize: 232000,
  },
  amThuc: {
    fileName: 'am-thuc-dia-phuong.jpg',
    url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=85&fm=jpg',
    fileSize: 215000,
  },
  songNuoc: {
    fileName: 'song-nuoc-mien-tay.jpg',
    url: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=1200&q=85&fm=jpg',
    fileSize: 229000,
  },
  phuSi: {
    fileName: 'nhat-ban-nui-phu-si.jpg',
    url: 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=1200&q=85&fm=jpg',
    fileSize: 241000,
  },
  kyoto: {
    fileName: 'nhat-ban-kyoto.jpg',
    url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&q=85&fm=jpg',
    fileSize: 288000,
  },
  seoul: {
    fileName: 'han-quoc-seoul.jpg',
    url: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?w=1200&q=85&fm=jpg',
    fileSize: 263000,
  },
  bangkok: {
    fileName: 'thai-lan-bangkok.jpg',
    url: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=1200&q=85&fm=jpg',
    fileSize: 277000,
  },
  singapore: {
    fileName: 'singapore-marina-bay.jpg',
    url: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=1200&q=85&fm=jpg',
    fileSize: 254000,
  },
  bali: {
    fileName: 'bali-indonesia.jpg',
    url: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1200&q=85&fm=jpg',
    fileSize: 299000,
  },
  daiLoan: {
    fileName: 'dai-loan-cuu-phan.jpg',
    url: 'https://images.unsplash.com/photo-1508248467877-aec1b08de376?w=1200&q=85&fm=jpg',
    fileSize: 246000,
  },
  khachSan5Sao: {
    fileName: 'khach-san-5-sao.jpg',
    url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=85&fm=jpg',
    fileSize: 265000,
  },
  bietThu: {
    fileName: 'biet-thu-nghi-duong.jpg',
    url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=1200&q=85&fm=jpg',
    fileSize: 242000,
  },
  doiCat: {
    fileName: 'doi-cat-mui-ne.jpg',
    url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&q=85&fm=jpg',
    fileSize: 219000,
  },
  phongNha: {
    fileName: 'dong-phong-nha.jpg',
    url: 'https://images.unsplash.com/photo-1504893524553-b855bce32c67?w=1200&q=85&fm=jpg',
    fileSize: 271000,
  },
  hoNui: {
    fileName: 'ho-nui-binh-minh.jpg',
    url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&q=85&fm=jpg',
    fileSize: 283000,
  },
  rungThong: {
    fileName: 'rung-thong-suong-mu.jpg',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=85&fm=jpg',
    fileSize: 305000,
  },
  daoHoang: {
    fileName: 'dao-hoang-nuoc-xanh.jpg',
    url: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=85&fm=jpg',
    fileSize: 264000,
  },
  thanhPhoDem: {
    fileName: 'thanh-pho-ve-dem.jpg',
    url: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1200&q=85&fm=jpg',
    fileSize: 251000,
  },
  baiCatTrang: {
    fileName: 'bai-bien-cat-trang.jpg',
    url: 'https://images.unsplash.com/photo-1473116763249-2faaef81ccda?w=1200&q=85&fm=jpg',
    fileSize: 227000,
  },
  denLong: {
    fileName: 'le-hoi-den-long.jpg',
    url: 'https://images.unsplash.com/photo-1513415277900-a62401e19be4?w=1200&q=85&fm=jpg',
    fileSize: 235000,
  },
  haGiang: {
    fileName: 'ha-giang-nui-da.jpg',
    url: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&q=85&fm=jpg',
    fileSize: 262000,
  },
};

const TOUR_IMAGES_BY_SLUG: Record<string, SeedPhoto[]> = {
  'kham-pha-phu-quoc-3n2d': [P.phuQuoc, P.lanSanHo, P.resortHoBoi, P.baiCatTrang, P.amThuc],
  'nha-trang-vinh-san-ho-vinwonders-3n2d': [
    P.nhaTrang,
    P.lanSanHo,
    P.daoHoang,
    P.khachSan5Sao,
    P.amThuc,
  ],
  'quy-nhon-ky-co-eo-gio-phu-yen-4n3d': [
    P.bienNhietDoi,
    P.baiCatTrang,
    P.daoHoang,
    P.nhaTrang,
    P.amThuc,
  ],
  'dao-ly-son-quang-ngai-3n2d': [P.daoHoang, P.bienNhietDoi, P.lanSanHo, P.baiCatTrang, P.nhaTrang],
  'phan-thiet-mui-ne-bau-trang-2n1d': [
    P.doiCat,
    P.baiCatTrang,
    P.resortHoBoi,
    P.nhaTrang,
    P.amThuc,
  ],
  'dao-phu-quy-ganh-hang-3n2d': [P.baiCatTrang, P.daoHoang, P.lanSanHo, P.bienNhietDoi, P.amThuc],
  'chinh-phuc-sapa-fansipan-3n2d': [P.sapa, P.camTrai, P.hoNui, P.rungThong, P.amThuc],
  'ha-giang-ma-pi-leng-nho-que-3n2d': [P.hoNui, P.sapa, P.trekking, P.camTrai, P.thacNuoc],
  'moc-chau-cau-kinh-bach-long-2n1d': [P.sapa, P.rungThong, P.thacNuoc, P.hoNui, P.camTrai],
  'cao-bang-thac-ban-gioc-ba-be-3n2d': [P.thacNuoc, P.hoNui, P.phongNha, P.rungThong, P.kayak],
  'tour-da-nang': [P.hoiAn, P.nhaTrang, P.bienNhietDoi, P.khachSan5Sao, P.amThuc],
  'di-san-da-nang-hoi-an-hue-4n3d': [P.hoiAn, P.denLong, P.chuaTamLinh, P.nhaTrang, P.amThuc],
  'ha-noi-duong-lam-thang-long-2n1d': [
    P.denLong,
    P.chuaTamLinh,
    P.ninhBinh,
    P.amThuc,
    P.thanhPhoDem,
  ],
  'da-lat-san-may-datanla-glamping-3n2d': [P.daLat, P.rungThong, P.camTrai, P.thacNuoc, P.bietThu],
  'mang-den-kon-tum-3n2d': [P.rungThong, P.thacNuoc, P.hoNui, P.camTrai, P.daLat],
  'buon-ma-thuot-ho-lak-dray-nur-3n2d': [P.thacNuoc, P.hoNui, P.rungThong, P.daLat, P.amThuc],
  'mien-tay-cho-noi-cai-rang-tra-su-3n2d': [P.songNuoc, P.kayak, P.amThuc, P.ninhBinh, P.rungThong],
  'ca-mau-dat-mui-u-minh-ha-3n2d': [P.songNuoc, P.rungThong, P.kayak, P.amThuc, P.hoNui],
  'du-thuyen-5-sao-vinh-ha-long-2n1d': [P.haLong, P.duThuyen, P.kayak, P.khachSan5Sao, P.amThuc],
  'vinh-lan-ha-cat-ba-viet-hai-2n1d': [P.haLong, P.kayak, P.daoHoang, P.duThuyen, P.baiCatTrang],
  'thai-lan-bangkok-pattaya-5n4d': [
    P.bangkok,
    P.chuaTamLinh,
    P.bienNhietDoi,
    P.thanhPhoDem,
    P.amThuc,
  ],
  'singapore-malaysia-5n4d': [P.singapore, P.thanhPhoDem, P.khachSan5Sao, P.amThuc, P.resortHoBoi],
  'bali-nusa-penida-ubud-4n3d': [P.bali, P.bienNhietDoi, P.resortHoBoi, P.bietThu, P.baiCatTrang],
  'han-quoc-seoul-nami-everland-5n4d': [P.seoul, P.thanhPhoDem, P.chuaTamLinh, P.amThuc, P.haGiang],
  'nhat-ban-tokyo-phu-si-kyoto-osaka-6n5d': [P.phuSi, P.kyoto, P.chuaTamLinh, P.haGiang, P.amThuc],
  'dai-loan-dai-bac-cuu-phan-5n4d': [P.daiLoan, P.denLong, P.thanhPhoDem, P.hoNui, P.amThuc],
  'con-dao-vieng-mo-co-sau-3n2d': [
    P.chuaTamLinh,
    P.phuQuoc,
    P.baiCatTrang,
    P.nhaTrang,
    P.resortHoBoi,
  ],
  'ninh-binh-trang-an-bai-dinh-2n1d': [P.ninhBinh, P.chuaTamLinh, P.kayak, P.hoNui, P.amThuc],
  'yen-tu-chua-ba-vang-2n1d': [P.chuaTamLinh, P.hoNui, P.rungThong, P.ninhBinh, P.denLong],
  'quang-binh-phong-nha-thien-duong-3n2d': [P.phongNha, P.kayak, P.thacNuoc, P.trekking, P.camTrai],
  'trekking-ta-nang-phan-dung-2n1d': [P.trekking, P.camTrai, P.hoNui, P.rungThong, P.thacNuoc],
};

const FALLBACK_BY_CATEGORY_SLUG: Record<string, SeedPhoto[]> = {
  'tour-bien-dao': [P.phuQuoc, P.baiCatTrang, P.lanSanHo, P.resortHoBoi, P.amThuc],
  'tour-nui-kham-pha': [P.sapa, P.hoNui, P.trekking, P.camTrai, P.thacNuoc],
  'tour-van-hoa-di-san': [P.hoiAn, P.denLong, P.chuaTamLinh, P.ninhBinh, P.amThuc],
  'tour-nghi-duong-cao-nguyen': [P.daLat, P.rungThong, P.bietThu, P.thacNuoc, P.camTrai],
  'tour-mien-tay-song-nuoc': [P.songNuoc, P.kayak, P.amThuc, P.ninhBinh, P.hoNui],
  'tour-du-thuyen-vinh': [P.haLong, P.duThuyen, P.kayak, P.daoHoang, P.khachSan5Sao],
  'tour-dong-nam-a': [P.bangkok, P.singapore, P.bali, P.resortHoBoi, P.amThuc],
  'tour-dong-bac-a': [P.phuSi, P.kyoto, P.seoul, P.daiLoan, P.thanhPhoDem],
  'tour-tam-linh-le-hoi': [P.chuaTamLinh, P.ninhBinh, P.denLong, P.hoNui, P.rungThong],
  'tour-trekking-trai-nghiem': [P.trekking, P.camTrai, P.phongNha, P.thacNuoc, P.hoNui],
};

export async function seedTourImages(dataSource: DataSource): Promise<void> {
  const tourRepo = dataSource.getRepository(Tour);
  const attachmentRepo = dataSource.getRepository(Attachment);

  const tours = await tourRepo.find({ relations: ['category'], order: { id: 'ASC' } });
  let addedTours = 0;
  let addedImages = 0;

  for (const tour of tours) {
    const existingCount = await attachmentRepo.count({
      where: {
        attachableType: AttachableType.TOUR,
        attachableId: Number(tour.id),
      },
    });
    if (existingCount > 0) {
      continue;
    }

    const photos = TOUR_IMAGES_BY_SLUG[tour.slug] ||
      FALLBACK_BY_CATEGORY_SLUG[tour.category?.slug || ''] || [
        P.phuQuoc,
        P.haLong,
        P.sapa,
        P.hoiAn,
        P.daLat,
      ];

    const records = photos.map((photo, idx) =>
      attachmentRepo.create({
        attachableType: AttachableType.TOUR,
        attachableId: Number(tour.id),
        url: photo.url,
        fileName: `${tour.slug}-${idx + 1}-${photo.fileName}`,
        fileType: 'image/jpeg',
        fileSize: photo.fileSize,
      }),
    );

    await attachmentRepo.save(records);
    addedTours += 1;
    addedImages += records.length;
  }

  if (addedImages > 0) {
    console.log(`+ Seeded ${addedImages} tour album images across ${addedTours} tours`);
  }
}
