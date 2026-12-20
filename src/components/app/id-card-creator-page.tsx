'use client';

import React, { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Upload, Download, User, Briefcase, Palette, Type, Maximize, Minus, Plus } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


type Template = {
  id: string;
  name: string;
};

const templates: Template[] = [
  { id: 'modern', name: 'Modern' },
  { id: 'classic', name: 'Classic' },
  { id: 'vibrant', name: 'Vibrant' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'corporate', name: 'Corporate' },
];

const fontOptions = [
    { value: 'font-sans', label: 'Sans Serif' },
    { value: 'font-serif', label: 'Serif' },
    { value: 'font-mono', label: 'Monospace' },
    { value: 'font-[Roboto,sans-serif]', label: 'Roboto' },
    { value: 'font-[Montserrat,sans-serif]', label: 'Montserrat' },
];

const colorPalette = [
  '#ffffff', '#000000', '#f44336', '#e91e63', '#9c27b0', '#673ab7', 
  '#3f51b5', '#2196f3', '#03a9f4', '#00bcd4', '#009688', '#4caf50', 
  '#8bc34a', '#cddc39', '#ffeb3b', '#ffc107', '#ff9800', '#ff5722', 
  '#795548', '#9e9e9e', '#607d8b'
];


export default function IdCardCreatorPage() {
  const [name, setName] = useState('Pramod Patil');
  const [title, setTitle] = useState('Creative Director');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [company, setCompany] = useState('Pramod Tattoo Studio');
  const [photo, setPhoto] = useState<string | null>('https://i.imgur.com/7k12EPD.png');
  const [logo, setLogo] = useState<string | null>('https://i.imgur.com/7k12EPD.png');
  
  // Customization State
  const [bgColor, setBgColor] = useState('#3f51b5');
  const [textColor, setTextColor] = useState('#ffffff');
  const [fontClass, setFontClass] = useState('font-sans');
  const [aspectRatio, setAspectRatio] = useState('portrait');
  const [borderRadius, setBorderRadius] = useState(16);

  const { toast } = useToast();

  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: React.Dispatch<React.SetStateAction<string | null>>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setter(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownload = async () => {
    const htmlToImage = await import('html-to-image');
    if (!cardRef.current) {
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'Card element not found.',
        });
        return;
    }
    
    htmlToImage.toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 })
      .then(function (dataUrl) {
        const link = document.createElement('a');
        link.download = `id-card-${name.replace(/\s+/g, '-').toLowerCase()}.png`;
        link.href = dataUrl;
        link.click();
      })
      .catch(function (error) {
        toast({
            variant: 'destructive',
            title: 'Download Failed',
            description: 'Could not generate the card image. Please try again.',
        });
        console.error('oops, something went wrong!', error);
      });
  };

  const ColorPicker = ({ color, setColor }: { color: string, setColor: (color: string) => void }) => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 w-10 p-0 border-2" style={{ backgroundColor: color }} />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2">
        <div className="grid grid-cols-6 gap-1">
          {colorPalette.map(c => (
            <Button
              key={c}
              className={cn('h-8 w-8 rounded-full border', c === color && 'ring-2 ring-ring')}
              style={{ backgroundColor: c }}
              onClick={() => setColor(c)}
            />
          ))}
           <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 p-1"/>
        </div>
      </PopoverContent>
    </Popover>
  );

  return (
    <div className="h-full flex flex-col lg:flex-row bg-muted/40">
      <ScrollArea className="flex-1 p-4 lg:p-6 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>ID Card Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="title">Title / Role</Label>
                    <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="company">Company / Organization</Label>
                    <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
                </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t">
                 <div className="space-y-2">
                    <Label>Profile Photo</Label>
                    <Button variant="outline" className="w-full" onClick={() => photoInputRef.current?.click()}>
                        <Upload className="mr-2 h-4 w-4"/> Upload Photo
                    </Button>
                    <input type="file" ref={photoInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, setPhoto)} />
                </div>
                <div className="space-y-2">
                    <Label>Company Logo</Label>
                    <Button variant="outline" className="w-full" onClick={() => logoInputRef.current?.click()}>
                        <Upload className="mr-2 h-4 w-4"/> Upload Logo
                    </Button>
                    <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, setLogo)} />
                </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
            <CardHeader><CardTitle>Customization</CardTitle><CardDescription>Fine-tune your design.</CardDescription></CardHeader>
            <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>Background Color</Label>
                        <ColorPicker color={bgColor} setColor={setBgColor} />
                    </div>
                     <div className="space-y-2">
                        <Label>Text Color</Label>
                        <ColorPicker color={textColor} setColor={setTextColor} />
                    </div>
                </div>
                <div className="space-y-2">
                    <Label>Font Style</Label>
                    <Select value={fontClass} onValueChange={setFontClass}>
                        <SelectTrigger><SelectValue/></SelectTrigger>
                        <SelectContent>
                            {fontOptions.map(font => <SelectItem key={font.value} value={font.value}>{font.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Aspect Ratio</Label>
                     <div className="grid grid-cols-3 gap-2">
                        <Button variant={aspectRatio === 'portrait' ? 'default' : 'outline'} onClick={() => setAspectRatio('portrait')}>Portrait</Button>
                        <Button variant={aspectRatio === 'landscape' ? 'default' : 'outline'} onClick={() => setAspectRatio('landscape')}>Landscape</Button>
                        <Button variant={aspectRatio === 'square' ? 'default' : 'outline'} onClick={() => setAspectRatio('square')}>Square</Button>
                    </div>
                </div>
                 <div className="space-y-2">
                    <Label>Border Radius: {borderRadius}px</Label>
                    <Slider value={[borderRadius]} onValueChange={(v) => setBorderRadius(v[0])} min={0} max={64} step={2} />
                </div>
            </CardContent>
        </Card>
         <Button size="lg" className="w-full" onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" /> Download ID Card
        </Button>
      </ScrollArea>
      <div className={cn("flex-1 flex items-center justify-center p-6 bg-gray-800/20", fontClass)}>
        <div 
            ref={cardRef} 
            className={cn("shadow-2xl text-center overflow-hidden transition-all", 
                {'w-72': aspectRatio === 'portrait'},
                {'w-96': aspectRatio === 'landscape'},
                {'w-80 h-80': aspectRatio === 'square'},
            )}
            style={{ 
                backgroundColor: bgColor, 
                color: textColor,
                borderRadius: `${borderRadius}px`
            }}
        >
            <div className={cn("flex flex-col items-center justify-center", {'p-8': aspectRatio !== 'landscape', 'flex-row p-6 gap-4': aspectRatio === 'landscape' })}>
                {photo ? (
                    <Image src={photo} alt="Profile" width={120} height={120} className={cn("border-4", {'rounded-full w-32 h-32': aspectRatio !== 'landscape', 'rounded-lg w-28 h-28': aspectRatio === 'landscape'})} style={{borderColor: textColor + '80'}} />
                ) : (
                     <div className={cn("flex items-center justify-center border-4 bg-black/20", {'rounded-full w-32 h-32': aspectRatio !== 'landscape', 'rounded-lg w-28 h-28': aspectRatio === 'landscape'})} style={{borderColor: textColor + '80'}}>
                        <User className="w-16 h-16 opacity-50" />
                     </div>
                )}
                 <div className={cn("mt-4", {'mt-0 text-left': aspectRatio === 'landscape'})}>
                    <h2 className="text-2xl font-bold">{name || "Your Name"}</h2>
                    <p className="font-medium text-base opacity-90">{title || "Your Title"}</p>
                </div>
            </div>
            <div className="px-4 py-3 text-left space-y-2" style={{backgroundColor: 'rgba(0,0,0,0.1)'}}>
                {logo && (
                     <Image src={logo} alt="Company Logo" width={40} height={40} className="rounded-md mb-2"/>
                )}
                <p className="text-sm"><strong>Company:</strong> {company || "Your Company"}</p>
                <p className="text-sm"><strong>Phone:</strong> {phone || "N/A"}</p>
            </div>
        </div>
      </div>
    </div>
  );
}
