// ═══════════════════════════════════════════════════════════════════
// TODO(день 2): НАСТРОЙ MULTER ДЛЯ ЗАГРУЗКИ ФОТО КОМНАТ
// Сейчас заглушка: multipart-тело не разбирается, req.file = undefined,
// поэтому тесты "фото" в stage1 красные.
//
// Шаги:
     import multer from 'multer';
     import { randomUUID } from 'node:crypto';
     import path from 'node:path';
     import { config } from '../config.js';
     import { AppError } from '../errors.js';
//   2. storage = multer.diskStorage({
//        destination: (req, file, cb) => cb(null, config.uploadDir),
//        filename: имя генерируем САМИ (клиентскому не доверяем!):
//          randomUUID() + расширение из file.mimetype по карте:
//          { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
//      });
//   3. fileFilter: если mimetype не в карте ->
//        cb(new AppError(400, 'VALIDATION', 'Недопустимый тип файла'));
//      иначе cb(null, true).
//   4. limits: { fileSize: config.maxPhotoMb * 1024 * 1024 }.
//   5. const upload = multer({ storage, fileFilter, limits });
//      export const uploadRoomPhoto = upload.single('photo');
// Лимит размера multer бросает MulterError - errorHandler уже умеет
// превращать его в 400 (смотри errors.js).
// ═══════════════════════════════════════════════════════════════════

// МЕСТО ХРАНЕНИЕ И РАСШИРЕНИЯ
const storage = multer.diskStorage({
  destination:(req,file,cb)=>{
    cb(null, config.uploadDir)
  },
  filename:(req,file,cb)=>{
    const extMap = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    }
    const ext = extMap[file.mimetype]
    cb(null, `${randomUUID()}${ext}`)
  }
})

// ФИЛЬТРАЦИЯ ПО ТИПАМ ФАЙЛОВ
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp']
  
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new AppError(400, 'VALIDATION', 'ТАКОЙ ТИП ДАННЫХ НЕДОУСТУПЕН'))
  }
}

// ЛИМИТЫ
const limits = {
  fileSize: config.maxPhotoMb *1024*1024
}

const upload = multer({ storage, fileFilter, limits })

export const uploadRoomPhoto = upload.single('photo')