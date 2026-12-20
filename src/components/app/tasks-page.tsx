'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Search, Plus, Trash2, Save, X, ListTodo } from 'lucide-react';
import { useAppState, type Task } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';

export default function TasksPage() {
  const { tasks, setTasks } = useAppState();
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const openAddDialog = () => {
    setEditingTask({ id: 0, title: '', content: '', date: new Date(), color: 'bg-card', folderId: null });
    setIsDialogOpen(true);
  };

  const openEditDialog = (task: Task) => {
    setEditingTask({ ...task });
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!editingTask || !editingTask.title) return;
    if (editingTask.id === 0) {
      setTasks([{ ...editingTask, id: Date.now(), date: new Date() }, ...tasks]);
    } else {
      setTasks(tasks.map(t => t.id === editingTask.id ? { ...editingTask, date: new Date() } : t));
    }
    setIsDialogOpen(false);
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [tasks, searchQuery]);

  return (
    <div className="h-full bg-[#0d1117] text-white">
      <div className="p-4 bg-[#161b22] border-b border-[#30363d] flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <Input 
            placeholder="Search tasks..." 
            className="pl-10 bg-[#0d1117] border-[#30363d]" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button onClick={openAddDialog} className="bg-[#FF8C00] text-black font-black uppercase"><Plus className="w-5 h-5"/></Button>
      </div>

      <div className="p-4 space-y-4">
        {filteredTasks.length > 0 ? (
          filteredTasks.map(task => (
            <Card key={task.id} className="bg-[#161b22] border-[#30363d] border-b-4 border-black cursor-pointer hover:border-[#FF8C00]" onClick={() => openEditDialog(task)}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-blue-500/10 rounded-xl"><ListTodo className="text-blue-500 w-5 h-5"/></div>
                <div className="flex-1">
                  <h3 className="font-black italic uppercase text-sm">{task.title}</h3>
                  <p className="text-[10px] text-gray-500 font-bold uppercase">{new Date(task.date).toLocaleDateString()}</p>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="text-center py-20 text-gray-600 font-black uppercase italic">No tasks active</div>
        )}
      </div>

      {isDialogOpen && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="bg-[#161b22] border-[#30363d] text-white">
            <DialogHeader><DialogTitle className="font-black italic uppercase">Manage Task</DialogTitle></DialogHeader>
            <div className="space-y-4 py-4">
              <Input placeholder="What needs to be done?" value={editingTask?.title || ''} onChange={(e) => setEditingTask(prev => prev ? {...prev, title: e.target.value} : null)} className="bg-[#0d1117] border-[#30363d]" />
              <Textarea placeholder="Details..." value={editingTask?.content || ''} onChange={(e) => setEditingTask(prev => prev ? {...prev, content: e.target.value} : null)} className="bg-[#0d1117] border-[#30363d]" />
            </div>
            <DialogFooter className="gap-2">
                {editingTask?.id !== 0 && <Button variant="destructive" onClick={() => { setTasks(tasks.filter(t => t.id !== editingTask!.id)); setIsDialogOpen(false); }}>DELETE</Button>}
                <Button onClick={handleSave} className="bg-[#FF8C00] text-black font-black uppercase">SAVE TASK</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
