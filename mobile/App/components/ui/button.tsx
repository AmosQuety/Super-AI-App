import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, TouchableOpacityProps } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../libs/utils';
import { GradientFill } from '../brand/gradient-fill';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'default' | 'destructive' | 'outline';
  loading?: boolean;
}

const VARIANT_CLASSES = {
  default: '',
  // A fixed red in both themes: the themed danger colour is too light behind white text.
  destructive: 'bg-red-600 active:bg-red-700',
  outline: 'border border-edge bg-transparent active:bg-raised',
};

export const Button = React.forwardRef<React.ElementRef<typeof TouchableOpacity>, ButtonProps>(
  ({ title, variant = 'default', loading, className, disabled, ...props }, ref) => {
    const { palette, gradients } = useAppTheme();
    const isOutline = variant === 'outline';

    return (
      <TouchableOpacity
        ref={ref}
        className={cn(
          'min-h-[48px] flex-row items-center justify-center overflow-hidden rounded-xl px-4 py-3',
          VARIANT_CLASSES[variant],
          disabled && 'opacity-50',
          className
        )}
        disabled={disabled || loading}
        {...props}>
        {variant === 'default' && <GradientFill colors={gradients.action} />}
        {loading && (
          <ActivityIndicator
            size="small"
            color={isOutline ? palette.ink : '#ffffff'}
            className="mr-2"
          />
        )}
        <Text className={cn('text-base font-semibold', isOutline ? 'text-ink' : 'text-white')}>
          {title}
        </Text>
      </TouchableOpacity>
    );
  }
);

Button.displayName = 'Button';
