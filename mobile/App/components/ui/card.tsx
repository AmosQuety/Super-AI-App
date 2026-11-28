import React from 'react';
import { View } from 'react-native';
import { cn } from '../../utils/formatters';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <View className={cn('rounded-2xl border border-edge bg-surface p-6', className)}>
      {children}
    </View>
  );
}
