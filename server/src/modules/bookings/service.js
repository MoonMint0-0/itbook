import { AppError } from '../../shared/errors.js';
import { fail, asInt, asText } from '../../shared/validate.js';
import * as repo from './repo.js';
import * as roomsRepo from '../rooms/repo.js';

// ═══════════════════════════════════════════════════════════════════
// ЭТО ТВОЙ ГЛАВНЫЙ ФАЙЛ ПРАКТИКИ (день 4). routes и repo готовы.
// Правила: только throw new AppError(...), никаких req/res здесь.
// Даты - строки 'YYYY-MM-DD' (локальная таймзона сервера).
// Сегодня: const today = new Date(); формат собирай через getFullYear/
// getMonth+1/getDate с padStart(2,'0') - toISOString даст UTC, не бери его.
// Строки 'YYYY-MM-DD' сравниваются лексикографически как даты.
// ═══════════════════════════════════════════════════════════════════
function getToday(){
  const today = new Date()
  const yers = today.getFullYear()
  const mounth = String(today.getMonth()+1).padStart(2,"0")
  const day = String(today.getDate()).padStart(2,"0")
  
  return `${yers}-${mounth}-${day}`
}

// ─── TODO(день 4): getSlots ────────────────────────────────────────
// GET /api/rooms/:id/slots?date= -> массив РОВНО из 12 элементов.
// Шаги:
//   1. date обязательна, формат /^\d{4}-\d{2}-\d{2}$/ и реальная дата -> иначе 400.
//   2. Окно: today ≤ date ≤ today+14 -> иначе 400.
//   3. Комната существует и isActive -> иначе 404 (roomsRepo.findById).
//   4. const active = await repo.findActiveByRoomDate(roomId, date);
//   5. Собери цикл for (let h = 8; h <= 19; h++):
//      { slot: h,
//        label: `${String(h).padStart(2,'0')}:00-${String(h+1).padStart(2,'0')}:00`,
//        status: занят ? 'busy' : 'free',
//        isMine: занят && запись.userId === user.id }
//      (тире в label - короткое "-", как в контракте!)
export async function getSlots(roomId, date, user) {
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)){
    throw new AppError(400, 'VALIDATION', 'неправильный формат даты');
  }

  const today = new Date()
  const todayString = getToday()

  const maxData = new Date(today)
  maxData.setDate(maxData.getDate()+14)
  const maxDaytaString = `${maxData.getFullYear()}-${String(maxData.getMonth()+1).padStart(2,"0")}-${String(maxData.getDate()).padStart(2,"0")}`

  if(date<todayString||date>maxDaytaString){
    throw new AppError(400, 'VALIDATION', 'неправильный формат даты');
  }

  const room = await roomsRepo.findById(roomId)
  if(!room || !room.isActive){
    throw new AppError(404, 'NOT_FOUND', 'комната не найдена')
  }

  const activeBookings = await repo.findActiveByRoomDate(roomId, date)

  const slots = []
  for (let h = 8; h <= 19; h++){
    const busy = activeBookings.find(b => b.slot === h)

    slots.push({
      slot: h,
      label: `${String(h).padStart(2,'0')}:00-${String(h+1).padStart(2,'0')}:00`,
      status: busy ? 'busy' : 'free',
      isMine: busy ? busy.userId === user.id : false
    })
  }
  return slots
}

// ─── TODO(день 4): create ──────────────────────────────────────────
// POST /api/bookings {roomId, date, slot, purpose} -> 201 (объект брони).
// Цепочка проверок (порядок важен для тестов):
//   1. roomId = asInt(body.roomId, 'roomId', {min:1});
//      date - формат+окно как в getSlots -> 400;
//      slot = asInt(body.slot, 'slot', {min:8, max:19});
//      purpose - необязательный, asText(..., {min:0, max:200}).
//   2. Если date === сегодня и slot <= new Date().getHours() -> 400
//      "Слот уже начался или прошёл".
//   3. Комната существует и активна -> иначе 404.
//   4. repo.existsActive(...) -> если занят, 409 SLOT_TAKEN (понятная ошибка).
//   5. INSERT - обязательно в try/catch: гонка двух запросов проходит
//      шаг 4 одновременно, гарантия - уникальный индекс в БД:
//        try { return await repo.insert({ userId: user.id, roomId, date, slot, purpose }); }
//        catch (err) {
//          if (err.code === '23505') throw new AppError(409, 'SLOT_TAKEN', 'Слот уже занят');
//          throw err;
//        }
export async function create(user, body) {
  const roomId=asInt(body.roomId,"roomId",{min:1})

  if(!body.date||!/^\d{4}-\d{2}-\d{2}$/.test(body.date)){
    throw new AppError(400, 'VALIDATION', 'неправильный формат даты')
  }

  const todayString = getToday()
  const today = new Date()
  const maxData = new Date(today)

  maxData.setDate(maxData.getDate()+14)

  const maxDateString = `${maxData.getFullYear()}-${String(maxData.getMonth() + 1).padStart(2, '0')}-${String(maxData.getDate()).padStart(2, '0')}`

  if(body.date<todayString||body.date>maxDateString){
    throw new AppError(400, 'VALIDATION', 'дата не доcтупна')
  }

  const slot = asInt(body.slot,"slot",{min:8,max:19})
  const purpose = body.purpose ? asText(body.purpose,"purpose",{min:0, max: 200}):""

  if(body.date===todayString&&slot <= today.getHours()){
    throw new AppError(400, 'VALIDATION', 'слот начался или уже прошёл');
  }

  const room = await roomsRepo.findById(roomId)
  if(!room||!room.isActive){
    throw new AppError(404, 'NOT_FOUND', 'такой комнты не нашлось');
  }

  const isBusy = await repo.existsActive(roomId,body.date,slot)
  if(isBusy){
    throw new AppError(409, 'SLOT_TAKEN', 'слот занят');
  }

  try {
    return await repo.insert({ 
      userId: user.id, 
      roomId, 
      date: body.date, 
      slot, 
      purpose 
    })
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError(409, 'SLOT_TAKEN', 'Слот уже занят')
    }
    throw err
  }
}

// ─── TODO(день 4): listMy ──────────────────────────────────────────
// GET /api/bookings/my?status= -> массив моих броней (с roomName).
// status необязателен; если пришёл - только 'active'|'cancelled', иначе 400.
// return repo.findByUser(user.id, status);
export async function listMy(user, status) {
  if(status&&status!=="active"&&status!=="cancelled"){
    throw new AppError(400, 'VALIDATION', 'такой статус недоступен');
  }
  return repo.findByUser(user.id,status)
}

// ─── TODO(день 4): cancel ──────────────────────────────────────────
// POST /api/bookings/:id/cancel -> объект брони со status='cancelled'.
//   1. id целое -> 400; repo.findById -> нет -> 404.
//   2. Уже cancelled -> 400 VALIDATION "Бронь уже отменена".
//   3. ПРОВЕРКА ВЛАДЕЛЬЦА (ПК 5.3!):
//      booking.userId !== user.id && user.role !== 'admin' -> 403 FORBIDDEN.
//   4. return repo.setStatus(id, 'cancelled');
// Отмена - это статус, НЕ DELETE: история сохраняется, слот освобождается
// (частичный уникальный индекс допускает новую активную бронь).
export async function cancel(user, id) {
  if(!Number.isInteger(id)){
    throw new AppError(400, 'VALIDATION', 'неверный id')
  }

  const booking = await repo.findById(id)
  if(!booking){
    throw new AppError(404, 'NOT_FOUND', 'такой брони нету')
  }

  if(booking.status==="cancelled"){
    throw new AppError(400, 'VALIDATION', 'бронь отменена')
  }

  if(booking.userId!==user.id&&user.role!=="admin"){
    throw new AppError(403, 'FORBIDDEN', 'у тебя нету прав на отмену этой брони, пиздуй от сюда')
  }

  return repo.setStatus(id,"cancelled")
}

// ─── TODO(день 4): listAll (админ) ─────────────────────────────────
// GET /api/bookings?date=&roomId= -> все брони с userName/roomName.
// Фильтры опциональны: date - формат как выше; roomId - asInt({min:1}).
// return repo.findAllWithNames({ date, roomId });
export async function listAll(filters) {
  const result = {}
  if(filters.date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(filters.date)){
      throw new AppError(400, 'VALIDATION', 'форамт даты неправильный, иди учись бл***');
    }
    result.date = filters.date
  }

  if(filters.roomId){
    result.roomId = asInt(filters.roomId,"roomid",{min:1})
  }
  return repo.findAllWithNames(result)
}