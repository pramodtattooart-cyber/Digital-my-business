'use client';
import { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, RefreshCw, Play, Pause, TimerReset, List } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import RemindersPage from '@/components/app/reminders-page';

type TimeZone = {
  city: string;
  timeZone: string;
  offset?: string;
};

const initialTimeZones: TimeZone[] = [
  { city: 'New Delhi', timeZone: 'Asia/Kolkata' },
  { city: 'London', timeZone: 'Europe/London' },
];

const calculateTimeDifference = (localTimeZone: string, targetTimeZone: string): string => {
    try {
        const now = new Date();
        // A robust way to get offset in minutes for any timezone
        const localOffset = new Date(now.toLocaleString('en-US', { timeZone: localTimeZone })).getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
        const targetOffset = new Date(now.toLocaleString('en-US', { timeZone: targetTimeZone })).getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'UTC' })).getTime();

        const offsetMs = targetOffset - localOffset;
        if (offsetMs === 0) return 'Local time zone';

        const offsetHours = Math.floor(offsetMs / (1000 * 60 * 60));
        const offsetMinutes = Math.abs(Math.round((offsetMs % (1000 * 60 * 60)) / (1000 * 60)));

        const hoursText = offsetHours !== 0 ? `${Math.abs(offsetHours)} hrs` : '';
        const minutesText = offsetMinutes !== 0 ? `${offsetMinutes} mins` : '';
        const direction = offsetMs > 0 ? 'ahead' : 'behind';
        
        return `${hoursText} ${minutesText} ${direction}`.trim();
    } catch (e) {
        console.error("Timezone difference calculation error:", e);
        return 'Difference unavailable';
    }
};

const WorldClockTab = () => {
    const [time, setTime] = useState<Date | null>(null);
    const [timeZones, setTimeZones] = useState<TimeZone[]>(initialTimeZones);
    const [localTimeZone, setLocalTimeZone] = useState('');

    useEffect(() => {
        setTime(new Date());
        const timerId = setInterval(() => setTime(new Date()), 1000);

        const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        setLocalTimeZone(detectedTimeZone);
        
        setTimeZones(prev => 
            prev.map(tz => ({
                ...tz,
                offset: calculateTimeDifference(detectedTimeZone, tz.timeZone)
            }))
        );

        return () => clearInterval(timerId);
    }, []);

    const formattedTime = time
        ? time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })
        : '--:--:--';
    const formattedDate = time
        ? time.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
        : 'Loading date...';

    const WorldClockCard = ({ city, timeZone, offset }: TimeZone) => {
        const cityTime = time
            ? time.toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true })
            : '--:-- --';
        return (
            <Card>
                <CardContent className="p-4 flex justify-between items-center">
                    <div>
                        <p className="font-semibold text-lg">{city}</p>
                        <p className="text-sm text-muted-foreground">{offset}</p>
                    </div>
                    <p className="text-4xl font-light">{cityTime.split(' ')[0]}<span className="text-2xl ml-1">{cityTime.split(' ')[1]}</span></p>
                </CardContent>
            </Card>
        );
    };
    
    return (
        <div className="p-4 sm:p-6 flex flex-col items-center">
            <Card className="w-full max-w-4xl mx-auto mb-8 text-center shadow-lg bg-gradient-to-r from-blue-500 to-purple-600 text-primary-foreground">
                <CardContent className="p-6">
                    <h1 className="text-6xl md:text-7xl font-bold tracking-wider">{formattedTime}</h1>
                    <p className="text-lg mt-2">{formattedDate}</p>
                </CardContent>
            </Card>
            <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
                {timeZones.map(tz => <WorldClockCard key={tz.city} {...tz} />)}
            </div>
            <div className="w-full max-w-4xl mx-auto mt-6 flex justify-end">
                <Button size="icon" className="rounded-full h-14 w-14 shadow-lg"><Plus className="h-7 w-7" /></Button>
            </div>
        </div>
    );
}

const StopwatchTab = () => {
    const [time, setTime] = useState(0);
    const [isActive, setIsActive] = useState(false);
    const [laps, setLaps] = useState<number[]>([]);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (isActive) {
            timerRef.current = setInterval(() => {
                setTime(prevTime => prevTime + 10);
            }, 10);
        } else {
            if (timerRef.current) clearInterval(timerRef.current);
        }
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [isActive]);

    const handleStart = () => setIsActive(true);
    const handleStop = () => setIsActive(false);
    const handleReset = () => {
        setIsActive(false);
        setTime(0);
        setLaps([]);
    };
    const handleLap = () => {
        if (isActive) {
            setLaps(prevLaps => [...prevLaps, time]);
        }
    };
    
    const formatTime = (ms: number) => {
        const minutes = Math.floor(ms / 60000).toString().padStart(2, '0');
        const seconds = Math.floor((ms % 60000) / 1000).toString().padStart(2, '0');
        const milliseconds = Math.floor((ms % 1000) / 10).toString().padStart(2, '0');
        return { minutes, seconds, milliseconds };
    };

    const { minutes, seconds, milliseconds } = formatTime(time);

    return (
        <div className="p-4 sm:p-6 flex flex-col items-center">
            <Card className="w-full max-w-md mx-auto mb-8 text-center shadow-lg bg-card">
                <CardContent className="p-8">
                    <p className="font-mono text-7xl md:text-8xl tracking-wider">
                        {minutes}:{seconds}<span className="text-4xl md:text-5xl text-muted-foreground align-middle">.{milliseconds}</span>
                    </p>
                </CardContent>
            </Card>
            <div className="w-full max-w-md mx-auto grid grid-cols-2 gap-4 mb-8">
                <Button variant="outline" size="lg" onClick={handleLap} disabled={!isActive}><List className="mr-2"/> Lap</Button>
                <Button variant="outline" size="lg" onClick={handleReset}><TimerReset className="mr-2"/> Reset</Button>
            </div>
            <Button 
                size="lg" 
                className="w-48 h-16 rounded-full text-2xl shadow-lg"
                onClick={isActive ? handleStop : handleStart}
            >
                {isActive ? <Pause className="mr-2"/> : <Play className="mr-2"/>}
                {isActive ? 'Stop' : 'Start'}
            </Button>
            {laps.length > 0 && (
                <Card className="w-full max-w-md mx-auto mt-8">
                    <CardContent className="p-4 max-h-48 overflow-y-auto">
                        <ul className="space-y-2">
                            {laps.map((lap, index) => {
                                const { minutes, seconds, milliseconds } = formatTime(lap);
                                return (
                                    <li key={index} className="flex justify-between items-center text-sm font-mono border-b pb-1">
                                        <span>Lap {index + 1}</span>
                                        <span>{minutes}:{seconds}.{milliseconds}</span>
                                    </li>
                                );
                            }).reverse()}
                        </ul>
                    </CardContent>
                </Card>
            )}
        </div>
    );
};


const AlarmTab = () => {
    return <RemindersPage />;
}


export default function WatchPage() {
  return (
    <div className="bg-muted/40 h-full">
      <Tabs defaultValue="world-clock" className="h-full flex flex-col">
        <TabsList className="grid w-full grid-cols-3 rounded-none">
          <TabsTrigger value="world-clock">World Clock</TabsTrigger>
          <TabsTrigger value="stopwatch">Stopwatch</TabsTrigger>
          <TabsTrigger value="alarm">Alarm</TabsTrigger>
        </TabsList>
        <TabsContent value="world-clock" className="flex-1 overflow-y-auto">
            <WorldClockTab />
        </TabsContent>
        <TabsContent value="stopwatch" className="flex-1 overflow-y-auto">
            <StopwatchTab />
        </TabsContent>
        <TabsContent value="alarm" className="flex-1 overflow-y-auto">
            <AlarmTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
