/**
 * Says the result at the door out loud with the browser's voice (Web Speech API), in Spanish.
 * Without a voice on the device it stays silent: the screen already says everything.
 */
import type { StationEvent } from '@/application/attendance/station-event';
import type { Announcer } from '@/application/ports';
import { studentLabel } from '@/domain/students/student';
import { es } from '@/adapters/i18n/es';

/** What to say for an event; null when the screen is enough. */
export function phraseOf(event: StationEvent): string | null {
  switch (event.kind) {
    case 'ENTRY':
      return es.voice.entry(event.member.firstName, event.at);
    case 'EXIT':
      return es.voice.exit(event.member.firstName, event.at);
    case 'ALREADY_REGISTERED':
      return es.voice.already(event.member.firstName);
    case 'MULTIPLE_FACES':
      return es.voice.twoFaces;
    case 'AMBIGUOUS':
      return es.voice.closer;
    case 'STUDENT_ENTRY':
      return es.voice.studentEntry(event.student.fullName);
    case 'STUDENT_EXIT':
      return event.authorizedBy ? null : es.voice.studentExit(event.student.fullName);
    case 'PICKUP_AUTHORIZED':
      // The staff inside hears whom to call.
      return es.voice.pickup(event.students.map(studentLabel).join(', '), event.guardian.fullName);
    default:
      return null;
  }
}

export function speechAnnouncer(synth: SpeechSynthesis | undefined): Announcer {
  return {
    announce(event) {
      const phrase = phraseOf(event);
      if (!synth || !phrase) return;
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang = 'es-PE';
      synth.cancel();
      synth.speak(utterance);
    },
  };
}
