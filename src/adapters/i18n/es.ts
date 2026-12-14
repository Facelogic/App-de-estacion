/**
 * Every text the station shows or says, in Spanish (Peru). The code is in English; what people
 * read is here, so another language means another file like this one.
 */
import type { StationService } from '@/domain/station/station-service';
import { formatDuration, localTime, toLocal, type Instant } from '@/domain/time/time';

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

/** "Buenos días" until noon, "Buenas tardes" until 19:00, then "Buenas noches". */
function salutation(at: Instant): string {
  const minute = toLocal(at).minuteOfDay;
  if (minute < 12 * 60) return 'Buenos días';
  if (minute < 19 * 60) return 'Buenas tardes';
  return 'Buenas noches';
}

const SERVICE_LABEL: Readonly<Record<StationService, string>> = {
  STAFF_ATTENDANCE: 'asistencia de personal',
  STUDENT_PICKUP: 'recojo de alumnos',
  FULL_DOOR: 'asistencia y recojo',
};

export const es = {
  app: {
    name: 'Estación Recojo Seguro',
    loading: 'Cargando la estación…',
  },

  status: {
    online: 'En línea',
    offline: 'Sin conexión',
    queued: (n: number) => plural(n, 'marcaje en cola', 'marcajes en cola'),
    menu: 'Menú',
    stationLabel: (name: string, service: StationService) => `${name}: ${SERVICE_LABEL[service]}`,
  },

  login: {
    title: 'Ingreso del personal de puerta',
    subtitle: 'Abra la estación con su correo y su PIN de personal de puerta.',
    emailLabel: 'Correo',
    emailPlaceholder: 'nombre@colegio.edu.pe',
    continue: 'Continuar',
    pinTitle: 'Escriba su PIN',
    pinHelp: (email: string) => `PIN de 8 dígitos de ${email}.`,
    pinChecked: 'El PIN se comprueba en el servidor, no en la pantalla.',
    changeEmail: 'Usar otro correo',
    signingIn: 'Ingresando…',
    errors: {
      INVALID_EMAIL: 'Escriba un correo válido.',
      INVALID_PIN: 'El PIN tiene 8 dígitos.',
      WRONG_CREDENTIALS: 'El correo o el PIN no son correctos.',
      NOT_DOOR_STAFF:
        'Esta cuenta no es del personal de puerta. La estación solo la abre el personal de puerta.',
      OFFLINE: 'No hay conexión con el servidor. Revise la red e intente de nuevo.',
      LOCKED: (minutes: number) =>
        `Tres PIN errados: el ingreso está bloqueado por ${plural(minutes, 'minuto', 'minutos')}.`,
    },
  },

  setup: {
    title: '¿Qué estación es este equipo?',
    subtitle: 'Elija la puerta donde está instalado. Se recuerda en este equipo.',
    none: 'El colegio no tiene estaciones registradas. Pida al administrador que la registre en el panel.',
    loading: 'Buscando las estaciones del colegio…',
    failed: 'No se pudieron cargar las estaciones. Revise la conexión.',
    retry: 'Intentar de nuevo',
    signOut: 'Cerrar sesión',
  },

  idle: {
    title: 'Mire a la cámara',
    staffHint: 'Personal: su entrada o salida se registra sola. No necesita tocar la pantalla.',
    studentHint: 'Alumnos: muestren el QR de su gafete.',
    pickupHint: 'Padres y tutores: su rostro autoriza el recojo.',
    noBadge: 'Sin gafete: escribir DNI del alumno',
    haveCode: 'Tengo un código de recojo',
    offlineHint: 'La validación funciona sin internet.',
    queuedHint: (n: number) =>
      `${plural(n, 'marcaje', 'marcajes')} en cola. Se enviarán al volver la señal.`,
    rosterFromCache: 'Sin conexión al abrir: se usa la última lista de personal guardada.',
    noFaces:
      'La cámara aún no tiene rostros enrolados de este colegio: no reconocerá a nadie hasta que los reciba del servidor.',
  },

  /** The real camera, while it is not showing the image. */
  liveCamera: {
    off: 'Cámara apagada',
    starting: 'Encendiendo la cámara y el reconocimiento…',
    ready: '',
    denied:
      'Sin permiso para usar la cámara. Permítalo en el navegador y vuelva a abrir la estación.',
    noCamera: 'No se encontró una cámara conectada a este equipo.',
    busy: 'La cámara está en uso por otra aplicación. Ciérrela y vuelva a abrir la estación.',
    unsupported: 'Este navegador no permite usar la cámara. Use Chrome o Edge actualizados.',
    failed:
      'No se pudo encender el reconocimiento facial. Revise la conexión y vuelva a abrir la estación.',
  },

  camera: {
    badgeRead: 'QR leído',
    dniTyped: 'DNI del alumno',
    badgeInvalid: 'Gafete no válido',
    validated: 'Rostro validado',
    noMatch: 'Sin coincidencia',
    twoFaces: 'Dos rostros a la vez',
    notReal: 'No parece un rostro real',
    lookAlike: 'Dos rostros parecidos',
  },

  event: {
    entry: 'Entrada registrada',
    entryLate: 'Entrada registrada con tardanza',
    exit: 'Salida registrada',
    onTime: (at: Instant, shift: string) => `${localTime(at)}, a tiempo. Turno ${shift}.`,
    late: (at: Instant, lateMin: number) =>
      `${localTime(at)}, ${plural(lateMin, 'minuto', 'minutos')} tarde.`,
    lateShift: (shift: string, start: string, tolerance: number) =>
      `Turno ${shift}: entrada ${start}, tolerancia ${plural(tolerance, 'minuto', 'minutos')}.`,
    worked: (at: Instant, workedMin: number) =>
      `${localTime(at)}. Hoy trabajó ${formatDuration(workedMin)}.`,
    overtime: (min: number) => `Horas extras: ${formatDuration(min)}.`,
    overnight: (at: Instant, entryAt: Instant, shift: string) =>
      `${localTime(at)}. Entró ayer a las ${localTime(entryAt)}, turno ${shift}.`,
    overnightWorked: (workedMin: number, breakMin: number) =>
      `Trabajó ${formatDuration(workedMin)}${breakMin > 0 ? `, con ${formatDuration(breakMin)} de refrigerio descontados` : ''}. Se cuenta como una sola jornada.`,
    flexibleExit: (at: Instant, todayMin: number) =>
      `${localTime(at)}. Marcado libre: hoy lleva ${formatDuration(todayMin)}.`,
    flexibleNote:
      'Sin horario fijo: no hay tardanza. Puede marcar entrada de nuevo cuando regrese.',
    flexibleEntry: (at: Instant) => `${localTime(at)}. Marcado libre, sin horario fijo.`,
    previousAutoClosed:
      'Ayer no marcó su salida: se cerró sola a las 16 horas de su entrada. El administrador del colegio puede corregirla en el panel.',
    forcedBy: (name: string) => `Salida autorizada por ${name} con su PIN. Queda en Auditoría.`,
    alreadyTitle: 'Su entrada ya está registrada',
    alreadyDetail: (entryAt: Instant, waitMin: number) =>
      `La registramos a las ${localTime(entryAt)}. Para marcar salida, espere ${plural(waitMin, 'minuto', 'minutos')} más.`,
    forceExit: 'Personal de puerta: forzar salida con PIN',
    dayCompleteTitle: 'Su jornada de hoy ya está registrada',
    dayCompleteDetail: (entryAt: Instant, exitAt: Instant, shift: string) =>
      `Ya marcó su entrada (${localTime(entryAt)}) y su salida (${localTime(exitAt)}) del turno ${shift}. No registramos nada.`,
    noShiftTitle: 'No tiene un turno asignado',
    noShiftDetail:
      'No registramos nada. Avise al administrador del colegio para que le asignen uno.',
    twoFacesKicker: 'Dos rostros a la vez',
    twoFacesTitle: 'Pase de uno en uno',
    twoFacesDetail: 'No marcamos nada hasta ver un solo rostro frente a la cámara.',
    spoofTitle: 'No pudimos confirmar que sea un rostro real',
    spoofDetail: 'No marcamos nada. Mire a la cámara sin lentes oscuros, gorra ni mascarilla.',
    spoofNote: 'Queda registrado con la foto como posible fraude.',
    unknownTitle: 'No lo reconocimos',
    unknownStaff:
      'si aún no tiene su rostro registrado, pida al administrador del colegio que lo enrole en esta estación. Hoy, su asistencia la registra el administrador en el panel.',
    unknownStaffLabel: 'Personal del colegio:',
    unknownVisitors: 'el personal de puerta lo atenderá.',
    staffNotHere:
      'ahora esta estación solo atiende el recojo de alumnos. Su asistencia no se registró.',
    visitorsNotHere:
      'ahora esta estación solo registra la asistencia del personal. El personal de puerta lo atenderá.',
    unknownVisitorsLabel: 'Familias y visitas:',
    lookAlikeTitle: 'Acérquese un poco y mire de frente',
    lookAlikeDetail:
      'No marcamos nada hasta estar seguros. Si se repite, avise al administrador del colegio.',
    dismiss: 'Listo',
  },

  /** What the station says out loud. */
  voice: {
    entry: (firstName: string, at: Instant) => `${salutation(at)}, ${firstName}`,
    exit: (firstName: string, at: Instant) => {
      const minute = toLocal(at).minuteOfDay;
      return minute < 12 * 60 ? `Hasta luego, ${firstName}` : `Hasta mañana, ${firstName}`;
    },
    already: (firstName: string) => `${firstName}, su entrada ya está registrada`,
    twoFaces: 'Pase de uno en uno',
    pickup: (students: string, guardian: string) => `${students}. Lo recoge ${guardian}`,
    studentEntry: (name: string) => `Bienvenido, ${name}`,
    studentExit: (name: string) => `Hasta mañana, ${name}`,
    closer: 'Acérquese un poco y mire de frente',
  },

  student: {
    entry: 'Entrada registrada',
    exit: 'Salida registrada',
    entryAt: (at: Instant) => `${localTime(at)}. Se avisó a su tutor.`,
    exitAt: (at: Instant) => `${localTime(at)}. Se avisó a su tutor.`,
    droppedBy: 'Lo dejó:',
    droppedByDetail: (guardian: string) =>
      `${guardian}, validado por rostro. Este paso es opcional.`,
    alone: 'Sale solo, con autorización escrita de su tutor.',
    byDni: 'Registrada con DNI.',
    pickedUpByCode: (name: string) => `Lo recoge ${name}, con código de recojo.`,
    byStaff: 'Entregado por el personal de puerta.',
    authorizedBy: (name: string) => `Autorizado por ${name} con su PIN. Queda en Auditoría.`,
    needsAdultTitle: 'Debe salir con un adulto autorizado',
    needsAdultDetail: 'Espere a su tutor o a quien lo recoja. El personal de puerta lo ayudará.',
    alreadyLeftTitle: 'Su salida ya está registrada',
    alreadyLeftDetail: (at: Instant) => `Salió hoy a las ${localTime(at)}.`,
    badgeUnknownTitle: 'No reconocemos este gafete',
    badgeUnknownDetail:
      'Si lo reimprimieron, el anterior ya no sirve. Toque «Sin gafete» y escriba su DNI.',
  },

  pickup: {
    authorized: 'Autorizado',
    picksUp: (students: string) => `Recoge a ${students}`,
    wait: 'Espere en la puerta. El personal ya lo está llamando.',
    verifiedBy: (name: string) => `DNI revisado por ${name}. Desde hoy recoge solo con su rostro.`,
    announceAgain: 'Personal: volver a anunciar',
    firstPickup: 'Primer recojo: el personal revisa su DNI una sola vez.',
    verifyDni: 'Personal: DNI revisado (con PIN)',
    verifyTitle: (guardian: string) => `Primer recojo de ${guardian}`,
    verifyDetail:
      'Compare el DNI físico con el nombre. Escriba su PIN de personal de puerta para entregar.',
    holdTitle: 'Un momento, por favor',
    holdDetail: 'El personal de puerta lo atenderá.',
    holdStaff: 'Personal: ver detalle (con PIN)',
    holdPinTitle: 'Detalle solo para el personal',
    holdPinDetail: 'Escriba su PIN de personal de puerta para ver el detalle.',
    holdStaffBar: 'Solo para el personal',
    holdStaffTitle: 'No entregar al alumno',
    holdStaffDetail: (guardian: string, student: string) =>
      `${guardian} tiene una restricción judicial para recoger a ${student}. Hoy no es un día permitido.`,
    holdStaffNote:
      'Los administradores del colegio ya recibieron el aviso. Mantenga la calma y espere al administrador.',
    backToDoor: 'Volver a la puerta',
    dropOffTitle: (guardian: string) => guardian,
    dropOffDetail: (students: string) =>
      `Puede dejar a ${students}: que muestre su gafete a la cámara.`,
    nothingTitle: (guardian: string) => guardian,
    nothingDetail: 'Sus alumnos ya salieron hoy.',
    unknownAction: 'Personal: elegir alumno solicitado',
    chooseTitle: '¿A quién entrega?',
    chooseDetail: (staff: string) =>
      `Entrega autorizada por ${staff}. Elija al alumno que pidieron.`,
    chooseSearch: 'Buscar por nombre o grado',
    chooseNone: 'No hay alumnos dentro del colegio.',
    chooseEmpty: 'Ningún alumno coincide.',
    choosePinTitle: 'Entrega por el personal',
    choosePinDetail:
      'El rostro no está registrado. Escriba su PIN de personal de puerta para elegir al alumno.',
  },

  dniEntry: {
    title: 'DNI del alumno',
    help: '8 dígitos. Sirve para la entrada y para la salida.',
    back: 'Volver',
    errors: {
      INVALID_DNI: 'El DNI tiene 8 dígitos.',
      NOT_FOUND: 'Ningún alumno del colegio tiene ese DNI.',
    },
    photo: 'Foto registrada del alumno',
    confirmTitle: (student: string) => `¿Es ${student}?`,
    confirmEntry:
      'Compare con la foto antes de confirmar. La entrada queda marcada como «registrada con DNI».',
    confirmExit:
      'Compare con la foto antes de confirmar. La salida queda marcada como «registrada con DNI».',
    confirmOther: 'Compare con la foto antes de confirmar.',
    yesEntry: 'Sí, registrar entrada',
    yesExit: 'Sí, registrar salida',
    yesOther: 'Sí, es el alumno',
    no: 'No',
  },

  codeEntry: {
    title: 'Código de recojo',
    help: 'Son los 6 dígitos que le envió el padre o la madre. Al confirmar, sonará un aviso para el personal de puerta.',
    back: 'Volver',
    checking: 'Comprobando el código…',
    errors: {
      INVALID_CODE: 'El código tiene 6 dígitos.',
      WRONG_CODE: 'Ese código no existe, ya se usó o venció.',
      OFFLINE: 'Sin conexión: el código no se puede comprobar ahora. Avise al personal de puerta.',
      LOCKED: (minutes: number) =>
        `Tres códigos errados: bloqueado por ${String(minutes)} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
      NOT_INSIDE: (student: string) =>
        `${student} ya no está en el colegio: su salida ya está registrada.`,
    },
    alertBar: 'Sonando: validación del personal de puerta',
    photo: 'Foto tomada ahora a quien recoge',
    codeLine: (code: string, by: string, at: Instant) =>
      `Código ${code}, generado por ${by} a las ${localTime(at)}`,
    pickerTitle: (name: string) => `Recoge: ${name}`,
    pickerDni: (dniLast4: string) => `DNI ****${dniLast4}`,
    studentLine: (student: string) => `Alumno: ${student}`,
    compare: 'Pida el DNI físico y compare nombre y número.',
    validate: 'Validar y entregar',
    reject: 'Rechazar',
    needsPin: 'Requiere el PIN del personal de puerta.',
    pinTitle: 'Validar el código de recojo',
    pinDetail: (name: string, student: string) =>
      `${name} recoge a ${student}. Escriba su PIN de personal de puerta.`,
  },

  pin: {
    keypadLabel: 'Teclado numérico',
    delete: 'Borrar',
    ok: 'OK',
    filled: (n: number, of: number) => `PIN con ${String(n)} de ${String(of)} dígitos escritos`,
    staffDetail: 'Escriba su PIN de personal de puerta.',
    staffOnly: 'Solo para el personal de puerta',
    lockRule:
      'El PIN se comprueba en el servidor, no en la pantalla. Tres PIN errados bloquean el ingreso por 5 minutos.',
    cancel: 'Cancelar',
    checking: 'Comprobando…',
    errors: {
      INVALID_PIN: 'El PIN tiene 8 dígitos.',
      WRONG_PIN: 'PIN incorrecto.',
      OFFLINE: 'Sin conexión: el PIN no se puede comprobar ahora.',
      NOT_SIGNED_IN: 'La estación no tiene una sesión abierta.',
      LOCKED: (minutes: number) =>
        `Tres PIN errados: bloqueado por ${plural(minutes, 'minuto', 'minutos')}.`,
    },
  },

  forceExit: {
    title: (name: string) => `Forzar la salida de ${name}`,
    detail: (entryAt: Instant, minutesAgo: number) =>
      `Entró a las ${localTime(entryAt)}, hace ${plural(minutesAgo, 'minuto', 'minutos')}. Escriba su PIN de personal de puerta.`,
  },

  menu: {
    title: '¿Qué desea hacer?',
    servicesLabel: 'Servicios de la estación',
    services: {
      STAFF_ATTENDANCE: {
        title: 'Asistencia de personal',
        detail: 'Registra la entrada y la salida del personal con su rostro.',
      },
      STUDENT_PICKUP: {
        title: 'Recojo de alumnos',
        detail: 'Valida a los padres por rostro y a los alumnos con gafete o DNI.',
      },
    },
    enrollStaff: {
      title: 'Enrolamiento de personal',
      detail: 'Registra el rostro del personal del colegio.',
    },
    enrollParents: {
      title: 'Enrolamiento de padres',
      detail: 'Registra el rostro de los padres y tutores.',
    },
    soon: 'Próximamente',
    inUse: 'En uso',
    doorTitle: 'También en la puerta',
    fullDoor: 'Asistencia y recojo a la vez',
    dni: 'Alumno sin gafete: escribir DNI',
    code: 'Tengo un código de recojo',
    deviceTitle: 'Este equipo (con PIN)',
    diagnostics: 'Diagnóstico técnico',
    changeStation: 'Cambiar la estación de este equipo',
    signOut: 'Cerrar la sesión de la estación',
    back: 'Volver a la puerta',
    note: 'Mientras el menú está abierto, la estación no marca.',
    noteReturn:
      'Mientras el menú está abierto, la estación no marca. Vuelve sola a la puerta tras 2 minutos sin uso.',
  },

  enrollment: {
    staffDetail:
      'Todavía no se puede enrolar al personal desde la estación. Por ahora lo hace un administrador del colegio en el panel, en «Enrolamiento de rostros».',
    parentsDetail:
      'Todavía no se puede enrolar a los padres desde la estación. Consulte con el administrador del colegio.',
    back: 'Volver al menú',
  },

  diagnostics: {
    title: 'Diagnóstico técnico',
    subtitle: 'Oculto para el personal. Sirve a soporte para revisar la precisión en sitio.',
    person: 'Persona reconocida',
    confidence: 'Confianza',
    margin: 'Margen sobre el 2.º candidato',
    antiFraud: 'Anti-fraude: real / en vivo',
    frames: 'Muestras seguidas',
    camera: 'Cámara',
    engine: 'Motor',
    enrolled: 'Personal en esta estación',
    systemTime: 'Hora del sistema',
    connection: 'Conexión',
    none: 'Aún nada reconocido',
    percent: (value: number, min: number) =>
      `${String(Math.round(value * 100))} % (mínimo ${String(Math.round(min * 100))} %)`,
    points: (value: number, min: number) =>
      `${String(Math.round(value * 100))} puntos (mínimo ${String(Math.round(min * 100))})`,
    scores: (real: number, live: number) =>
      `${real.toFixed(2).replace('.', ',')} / ${live.toFixed(2).replace('.', ',')}`,
    framesValue: (n: number) => `${String(n)} de ${String(n)} coinciden`,
    people: (n: number) => plural(n, 'persona', 'personas'),
    connectionValue: (online: boolean, queued: number) =>
      `${online ? 'En línea' : 'Sin conexión'}, ${plural(queued, 'marcaje en cola', 'marcajes en cola')}`,
    outcome: (name: string | null, outcome: string) => `${name ?? 'Sin coincidencia'}, ${outcome}`,
    outcomes: {
      ENTRY: 'entrada',
      EXIT: 'salida',
      ALREADY_REGISTERED: 'ya registrada',
      DAY_COMPLETE: 'jornada completa',
      NO_SHIFT: 'sin turno',
      MULTIPLE_FACES: 'dos rostros',
      SPOOF: 'posible fraude',
      UNRECOGNIZED: 'no reconocido',
      AMBIGUOUS: 'rostros parecidos',
      STUDENT_ENTRY: 'entrada de alumno',
      STUDENT_EXIT: 'salida de alumno',
      STUDENT_NEEDS_ADULT: 'alumno sin adulto',
      STUDENT_ALREADY_LEFT: 'alumno ya salió',
      BADGE_UNKNOWN: 'gafete no válido',
      PICKUP_AUTHORIZED: 'recojo autorizado',
      PICKUP_FIRST: 'primer recojo',
      PICKUP_HOLD: 'recojo retenido',
      GUARDIAN_DROP_OFF: 'tutor deja alumno',
      GUARDIAN_NOTHING_TO_PICK_UP: 'tutor sin alumnos',
    },
    close: 'Cerrar',
  },

  simulator: {
    realCamera:
      'Los rostros los ve la cámara real. Aquí quedan los gafetes, la hora y la conexión.',
    title: 'Simulador de cámara',
    hint: 'Solo para probar sin cámara real. La estación instalada no lo muestra.',
    showFace: (name: string) => `Rostro de ${name}`,
    stranger: 'Rostro no registrado',
    twoFaces: 'Dos rostros',
    photo: 'Foto o pantalla',
    lookAlike: 'Rostros parecidos',
    staffTitle: 'Personal',
    guardiansTitle: 'Tutores (rostro)',
    badgesTitle: 'Gafetes (QR)',
    showBadge: (name: string) => `Gafete de ${name}`,
    unknownBadge: 'Gafete anulado',
    othersTitle: 'Otros casos',
    codeHint: 'Código de recojo de prueba: 482 913. DNI de Diego Mamani: 73452118.',
    time: 'Hora simulada',
    realTime: 'Hora real',
    plusMinutes: (n: number) => `+${String(n)} min`,
    plusHours: (n: number) => `+${String(n)} h`,
    offline: 'Simular sin internet',
    open: 'Abrir simulador',
    close: 'Cerrar simulador',
  },
} as const;

export type Messages = typeof es;
