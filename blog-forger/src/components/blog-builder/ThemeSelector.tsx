import { Theme } from "./types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export const themes: Theme[] = [
  {
    id: 'default',
    name: 'Default',
    colors: {
      primary: '222.2 47.4% 11.2%',
      secondary: '210 40% 96.1%',
      background: '0 0% 100%',
      text: '222.2 47.4% 11.2%',
      accent: '210 40% 96.1%',
    },
    fonts: {
      heading: 'serif',
      body: 'sans-serif',
    },
  },
  {
    id: 'forest',
    name: 'Forest',
    colors: {
      primary: '142 70% 30%',
      secondary: '142 30% 90%',
      background: '60 20% 98%',
      text: '142 70% 15%',
      accent: '142 50% 40%',
    },
    fonts: {
      heading: 'serif',
      body: 'sans-serif',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    colors: {
      primary: '200 80% 40%',
      secondary: '200 30% 90%',
      background: '200 20% 98%',
      text: '200 80% 15%',
      accent: '180 60% 45%',
    },
    fonts: {
      heading: 'sans-serif',
      body: 'sans-serif',
    },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    colors: {
      primary: '25 95% 53%',
      secondary: '25 30% 90%',
      background: '30 20% 98%',
      text: '25 80% 15%',
      accent: '350 80% 55%',
    },
    fonts: {
      heading: 'serif',
      body: 'sans-serif',
    },
  },
  {
    id: 'lavender',
    name: 'Lavender',
    colors: {
      primary: '270 60% 50%',
      secondary: '270 30% 92%',
      background: '270 20% 98%',
      text: '270 60% 15%',
      accent: '300 50% 55%',
    },
    fonts: {
      heading: 'serif',
      body: 'sans-serif',
    },
  },
  {
    id: 'heritage',
    name: 'Heritage',
    colors: {
      primary: '167 68% 16%',
      secondary: '0 0% 96%',
      background: '0 0% 96.5%',
      text: '0 0% 0%',
      accent: '172 49% 72%',
    },
    fonts: {
      heading: 'literata',
      body: 'literata',
      ui: 'jost',
    },
  },
  {
    id: 'editorial',
    name: 'Editorial',
    colors: {
      primary: '0 0% 10%',
      secondary: '0 0% 95%',
      background: '0 0% 100%',
      text: '0 0% 10%',
      accent: '12 55% 45%',
    },
    fonts: {
      heading: 'playfair',
      body: 'literata',
      ui: 'jost',
      bodyWeight: 300,
    },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    colors: {
      primary: '220 80% 60%',
      secondary: '220 30% 20%',
      background: '220 30% 10%',
      text: '220 20% 95%',
      accent: '260 70% 60%',
    },
    fonts: {
      heading: 'sans-serif',
      body: 'sans-serif',
    },
  },
];

interface ThemeSelectorProps {
  selectedTheme: string;
  onSelect: (theme: Theme) => void;
}

export const ThemeSelector = ({ selectedTheme, onSelect }: ThemeSelectorProps) => {
  return (
    <div className="grid grid-cols-2 gap-3">
      {themes.map((theme) => (
        <button
          type="button"
          key={theme.id}
          onClick={() => onSelect(theme)}
          className={cn(
            "relative p-3 min-h-14 rounded-lg border-2 transition-all text-left",
            selectedTheme === theme.id
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          )}
        >
          {selectedTheme === theme.id && (
            <div className="absolute top-2 right-2">
              <Check className="h-4 w-4 text-primary" />
            </div>
          )}
          <div className="flex gap-1 mb-2">
            <div 
              className="w-6 h-6 rounded-full"
              style={{ backgroundColor: `hsl(${theme.colors.primary})` }}
            />
            <div 
              className="w-6 h-6 rounded-full"
              style={{ backgroundColor: `hsl(${theme.colors.secondary})` }}
            />
            <div 
              className="w-6 h-6 rounded-full border"
              style={{ backgroundColor: `hsl(${theme.colors.background})` }}
            />
          </div>
          <p className="text-sm font-medium">{theme.name}</p>
        </button>
      ))}
    </div>
  );
};
