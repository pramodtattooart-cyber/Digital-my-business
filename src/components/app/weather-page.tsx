'use client';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { MapPin, Wind, Gauge, Eye, Droplets, Sunrise, Sunset, Thermometer, Cloud, Cloudy, Sun } from 'lucide-react';
import { getWeather, type WeatherData } from '@/ai/flows/get-weather-flow';
import { Skeleton } from '@/components/ui/skeleton';

const WeatherIcon = ({ condition, className }: { condition: string; className?: string }) => {
    switch (condition?.toLowerCase()) {
        case 'clouds':
        case 'cloudy':
            return <Cloudy className={className} />;
        case 'clear':
             return <Sun className={className} />;
        default:
            return <Cloud className={className} />;
    }
};

export default function WeatherPage() {
  const [city, setCity] = useState('Mumbai');
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLocationDialogOpen, setIsLocationDialogOpen] = useState(false);
  const [inputCity, setInputCity] = useState(city);

  useEffect(() => {
    const fetchWeather = async () => {
      if (!city) return;
      setLoading(true);
      try {
        const data = await getWeather({ city });
        setWeatherData(data);
      } catch (error) {
        console.error("Failed to fetch weather data", error);
        setWeatherData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchWeather();
  }, [city]);

  const handleLocationChange = () => {
    setCity(inputCity);
    setIsLocationDialogOpen(false);
  };
  
  const currentDate = new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
  });

  if (loading) {
    return (
        <div className="p-4 space-y-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
        </div>
    );
  }

  if (!weatherData) {
    return (
        <div className="p-4 text-center">
            <p>Could not load weather data. Please try again.</p>
             <Dialog open={isLocationDialogOpen} onOpenChange={setIsLocationDialogOpen}>
              <DialogTrigger asChild>
                <Button>Set Location</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Change Location</DialogTitle>
                </DialogHeader>
                <div className="flex gap-2">
                  <Input
                    value={inputCity}
                    onChange={(e) => setInputCity(e.target.value)}
                    placeholder="Enter city name"
                  />
                  <Button onClick={handleLocationChange}>Set</Button>
                </div>
              </DialogContent>
            </Dialog>
        </div>
    );
  }

  const { current, forecast } = weatherData;

  return (
    <div className="p-4 space-y-4 bg-muted/40 h-full">
        <Card>
            <CardHeader className="flex flex-row justify-between items-start">
                <div>
                    <CardTitle className="text-2xl">{current.city}</CardTitle>
                    <p className="text-sm text-muted-foreground">{currentDate}</p>
                </div>
                <Dialog open={isLocationDialogOpen} onOpenChange={setIsLocationDialogOpen}>
                  <DialogTrigger asChild>
                     <Button variant="ghost" size="icon"><MapPin /></Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-xs">
                    <DialogHeader>
                      <DialogTitle>Change Location</DialogTitle>
                    </DialogHeader>
                    <div className="flex gap-2">
                      <Input
                        value={inputCity}
                        onChange={(e) => setInputCity(e.target.value)}
                        placeholder="Enter city name"
                      />
                      <Button onClick={handleLocationChange}>Set</Button>
                    </div>
                  </DialogContent>
                </Dialog>

            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                        <div className="flex items-start">
                             <span className="text-7xl font-bold">{Math.round(current.temperature)}</span>
                             <span className="text-2xl mt-2">°C</span>
                        </div>
                        <p className="capitalize text-lg">{current.condition}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <div className="flex items-center gap-2"><Thermometer className="w-4 h-4 text-muted-foreground"/> <span>Feeling:</span> <span className="font-semibold">{Math.round(current.feels_like)}°C</span></div>
                        <div className="flex items-center gap-2"><Wind className="w-4 h-4 text-muted-foreground"/> <span>Wind:</span> <span className="font-semibold">{current.wind_speed} km/h</span></div>
                        <div className="flex items-center gap-2"><Droplets className="w-4 h-4 text-muted-foreground"/> <span>Humidity:</span> <span className="font-semibold">{current.humidity}%</span></div>
                        <div className="flex items-center gap-2"><Gauge className="w-4 h-4 text-muted-foreground"/> <span>Pressure:</span> <span className="font-semibold">{current.pressure} hPa</span></div>
                        <div className="flex items-center gap-2"><Eye className="w-4 h-4 text-muted-foreground"/> <span>Visibility:</span> <span className="font-semibold">{current.visibility / 1000} km</span></div>
                    </div>
                </div>
            </CardContent>
        </Card>

        {forecast.map((day, index) => (
            <Card key={index}>
                <CardContent className="p-4 flex justify-between items-center">
                    <div>
                        <p className="font-semibold">{day.day}</p>
                        <p className="text-sm text-muted-foreground">{new Date(day.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <WeatherIcon condition={day.condition} className="w-8 h-8" />
                        <p className="font-bold text-lg">{Math.round(day.temp_max)}° / <span className="text-muted-foreground">{Math.round(day.temp_min)}°</span></p>
                    </div>
                    <div className="text-sm text-right">
                       <div className="flex items-center gap-2"><Wind className="w-4 h-4"/>{day.wind_speed} km/h</div>
                       <div className="flex items-center gap-2"><Droplets className="w-4 h-4"/>{day.humidity}%</div>
                    </div>
                </CardContent>
            </Card>
        ))}
    </div>
  );
}
