import { CloudRain, CloudSnow, CloudSun, Moon, Sun, Sunrise, Sunset, Wind } from 'lucide-react';
import { GameSettings, TimeOfDay, WeatherMode } from '../types/studio';
import { playUiClick } from '../utils/soundEngine';

interface WorldSkyPopoverProps {
  isOpen: boolean;
  settings: GameSettings;
  onUpdate: <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => void;
}

export function WorldSkyPopover({ isOpen, settings, onUpdate }: WorldSkyPopoverProps) {
  if (!isOpen) return null;

  const select = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onUpdate(key, value);
    playUiClick({ ...settings, [key]: value });
  };

  return (
    <div
      role="dialog"
      aria-label="World Sky and Weather"
      className="pointer-events-auto mt-2 mx-auto w-[min(340px,92vw)] bg-[#161524] border border-[#2d2b44] text-slate-100 rounded-xl shadow-2xl p-3.5 space-y-3.5"
    >
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
          Time of Day
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              ['morning', 'Morning', Sunrise],
              ['day', 'Day', Sun],
              ['sunset', 'Sunset', Sunset],
              ['night', 'Night', Moon],
            ] as Array<[TimeOfDay, string, typeof Sun]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => select('timeOfDay', id)}
              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                settings.timeOfDay === id && !settings.dayNightCycle
                  ? 'bg-pink-500 text-white border-pink-400'
                  : 'bg-[#211f35] text-slate-300 border-[#322f4d] hover:bg-[#2a2744]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 py-2 border-y border-[#26243d]">
        <div>
          <div className="text-xs font-semibold text-white">Day &amp; Night Cycle</div>
          <div className="text-[10px] text-slate-400">Smooth automatic sky progression</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.dayNightCycle}
          onClick={() => select('dayNightCycle', !settings.dayNightCycle)}
          className={`px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
            settings.dayNightCycle
              ? 'bg-pink-500 text-white border-pink-400'
              : 'bg-[#211f35] text-slate-300 border-[#322f4d]'
          }`}
        >
          {settings.dayNightCycle ? 'On' : 'Off'}
        </button>
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
          Weather
        </span>
        <div className="grid grid-cols-5 gap-1">
          {(
            [
              ['clear', 'Clear', CloudSun],
              ['rain', 'Rain', CloudRain],
              ['storm', 'Storm', Wind],
              ['snow', 'Snow', CloudSnow],
              ['fog', 'Fog', CloudSun],
            ] as Array<[WeatherMode, string, typeof Sun]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => select('weather', id)}
              className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-medium transition-colors cursor-pointer ${
                settings.weather === id
                  ? 'bg-pink-500 text-white border-pink-400'
                  : 'bg-[#211f35] text-slate-300 border-[#322f4d] hover:bg-[#2a2744]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
