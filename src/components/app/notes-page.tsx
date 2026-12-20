'use client';
import { useState, useMemo, useRef, ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Folder as FolderIcon,
  Image as ImageIcon,
  ArrowUpDown,
  FileText
} from 'lucide-react';
import Image from 'next/image';
import { useAppState, type Note } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';

const noteColors = [
  'bg-card',
  'bg-red-500',
  'bg-orange-500',
  'bg-yellow-500',
  'bg-green-500',
  'bg-teal-500',
  'bg-blue-500',
  'bg-purple-500',
];

const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
};

export default function NotesPage() {
  const { notes, setNotes } = useAppState();
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openAddDialog = () => {
    setEditingNote({
        id: 0,
        title: '',
        content: '',
        color: 'bg-card',
        date: new Date(),
        folderId: null
    });
    setIsAddEditOpen(true);
  };

  const openEditDialog = (note: Note) => {
    setEditingNote({ ...note });
    setIsAddEditOpen(true);
  };

  const handleDeleteNote = (id: number) => {
    setNotes(notes.filter((note) => note.id !== id));
    setIsAddEditOpen(false);
    setEditingNote(null);
  };
  
  const handleNoteFormChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!editingNote) return;
    setEditingNote({ ...editingNote, [e.target.name]: e.target.value });
  };
  
  const handleSaveNote = () => {
    if (!editingNote || !editingNote.title) return;
    if (editingNote.id === 0) {
      setNotes([{ ...editingNote, id: Date.now(), date: new Date() }, ...notes]);
    } else {
      setNotes(notes.map((n) => (n.id === editingNote.id ? {...editingNote, date: new Date()} : n)));
    }
    setEditingNote(null);
    setIsAddEditOpen(false);
  };

  const filteredAndSortedNotes = useMemo(() => {
    let result = notes.filter((note) =>
      note.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
    result.sort((a, b) => sortAsc ? a.date.getTime() - b.date.getTime() : b.date.getTime() - a.date.getTime());
    return result;
  }, [notes, searchQuery, sortAsc]);

  return (
    <div className="flex flex-col h-full bg-[#0d1117] text-white">
      <div className="flex items-center justify-between p-4 border-b border-[#30363d] bg-[#161b22]">
        <Input
          placeholder={`Search in ${notes.length} notes...`}
          className="bg-[#0d1117] border-[#30363d] text-white"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="flex-1 space-y-4 p-4 overflow-y-auto">
        {filteredAndSortedNotes.map((note) => (
          <div key={note.id} onClick={() => openEditDialog(note)} className="cursor-pointer">
            <div className="text-[10px] font-black uppercase text-gray-500 mb-1">{formatDate(note.date)}</div>
            <Card className={cn("bg-[#161b22] border-[#30363d] border-b-4 border-black", note.color !== 'bg-card' && note.color)}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#FF8C00]" />
                  <span className="font-bold italic uppercase">{note.title}</span>
                </div>
                <span className="text-[10px] text-gray-500 font-bold">{formatTime(note.date)}</span>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      <Button className="fixed bottom-8 right-8 w-16 h-16 rounded-full bg-[#FF8C00] shadow-2xl" onClick={openAddDialog}>
        <Plus className="w-8 h-8 text-black" />
      </Button>

      {isAddEditOpen && (
        <Dialog open={isAddEditOpen} onOpenChange={setIsAddEditOpen}>
          <DialogContent className="bg-[#161b22] border-[#30363d] text-white">
            <DialogHeader><DialogTitle className="font-black italic uppercase">{editingNote?.id === 0 ? 'Add Note' : 'Edit Note'}</DialogTitle></DialogHeader>
            <div className="space-y-4 py-4">
              <Input name="title" placeholder="Title" value={editingNote?.title || ''} onChange={handleNoteFormChange} className="bg-[#0d1117] border-[#30363d]" />
              <Textarea name="content" placeholder="Take a note..." value={editingNote?.content || ''} onChange={handleNoteFormChange} className="bg-[#0d1117] border-[#30363d] min-h-[120px]" />
              <div className="flex gap-2">
                {noteColors.map((color) => (
                    <div key={color} className={cn("w-6 h-6 rounded-full cursor-pointer border", color, editingNote?.color === color && "ring-2 ring-orange-500")} onClick={() => setEditingNote(prev => prev ? {...prev, color} : null)} />
                ))}
              </div>
            </div>
            <DialogFooter className="gap-2">
               {editingNote?.id !== 0 && <Button variant="destructive" onClick={() => handleDeleteNote(editingNote!.id)}>DELETE</Button>}
               <Button onClick={handleSaveNote} className="bg-[#FF8C00] text-black font-black uppercase">SAVE NOTE</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
