// Une icône par rubrique, au même trait partout
import { Armchair, Cake, CalendarDays, CalendarRange, ChartColumn, DoorOpen, FileText, Gauge, Landmark, MessageCircle, Package, Palette, PartyPopper, PawPrint, Settings, Sparkles, Ticket, Users, Wrench } from 'lucide-react';

const R = { tableau: Gauge, seances: Ticket, accueil: DoorOpen, placement: Armchair, calendrier: CalendarDays, ateliers: Palette, anniversaires: Cake, evenementiel: PartyPopper, silvanout: Sparkles, rendezvous: CalendarRange, commerce: FileText, recettes: Landmark, frequentation: ChartColumn, stocks: Package, animaux: PawPrint, personnel: Users, technique: Wrench, messages: MessageCircle, reglages: Settings };
export function Icone({ id, t = 20 }) { const I = R[id] || Ticket; return <I className="ic" size={t} strokeWidth={1.9} aria-hidden="true" />; }
