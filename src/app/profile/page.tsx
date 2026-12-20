'use client';
import { useUser, useAuth } from '@/firebase';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { Skeleton } from '@/components/ui/skeleton';
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { User as UserIcon, Mail, Phone, LogOut, Edit, ShoppingBag } from 'lucide-react';

export default function ProfilePage() {
    const { user, isUserLoading } = useUser();
    const auth = useAuth();
    const router = useRouter();

    const handleLogout = async () => {
        try {
            await signOut(auth);
            router.push('/login');
        } catch (error) {
            console.error('Logout failed:', error);
        }
    };

    if (isUserLoading || !user) {
        return (
            <div className="bg-muted/40 p-6 min-h-screen">
                <Card className="max-w-2xl mx-auto">
                    <CardHeader className="flex flex-col sm:flex-row items-center gap-4">
                         <Skeleton className="h-24 w-24 rounded-full" />
                         <div className="flex-1 space-y-2">
                             <Skeleton className="h-8 w-48" />
                             <Skeleton className="h-4 w-64" />
                         </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-10 w-24 ml-auto" />
                    </CardContent>
                </Card>
            </div>
        );
    }
    
    return (
        <div className="bg-muted/40 p-4 sm:p-6 min-h-screen font-sans">
            <Card className="max-w-2xl mx-auto shadow-lg">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                         <Image 
                            src={user.photoURL || `https://i.imgur.com/7k12EPD.png`} 
                            alt="User Avatar" 
                            width={96} 
                            height={96} 
                            className="w-24 h-24 rounded-full border-4 border-primary"
                        />
                        <div className="flex-1 text-center sm:text-left">
                            <CardTitle className="text-2xl">{user.displayName || "User"}</CardTitle>
                            <CardDescription className="text-muted-foreground mt-1">Your personal account details.</CardDescription>
                        </div>
                         <Button variant="outline" size="icon">
                            <Edit className="h-4 w-4" />
                         </Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                        <UserIcon className="w-5 h-5 text-muted-foreground" />
                        <span className="font-medium">{user.displayName || 'No name provided'}</span>
                    </div>
                     <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                        <Mail className="w-5 h-5 text-muted-foreground" />
                        <span className="font-medium">{user.email || 'No email provided'}</span>
                    </div>
                     <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                        <Phone className="w-5 h-5 text-muted-foreground" />
                        <span className="font-medium">{user.phoneNumber || 'No phone number'}</span>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end pt-4">
                    <Button variant="destructive" onClick={handleLogout}>
                        <LogOut className="mr-2 h-4 w-4" />
                        Logout
                    </Button>
                </CardFooter>
            </Card>

            <Card className="max-w-2xl mx-auto shadow-lg mt-6">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <ShoppingBag className="w-6 h-6" />
                        My Orders
                    </CardTitle>
                    <CardDescription>Your order history will appear here.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
                        No orders yet
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
