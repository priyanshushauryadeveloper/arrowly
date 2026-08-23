import React, { useEffect, useRef } from 'react';
import { platform } from '../lib/platform';

interface BannerProps {
    id: string;
    width?: number;
    height?: number;
    responsive?: boolean;
    className?: string;
}

export function Banner({ id, width, height, responsive, className = '' }: BannerProps) {
    const initializedRef = useRef(false);

    useEffect(() => {
        // Request the banner
        if (responsive) {
            platform.requestResponsiveBanner(id);
        } else if (width && height) {
            platform.requestBanner(id, width, height);
        }

        // Cleanup on unmount
        return () => {
            platform.clearBanner(id);
        };
    }, [id, responsive, width, height]);

    return (
        <div 
            id={id} 
            className={className} 
            style={responsive ? undefined : { width: `${width}px`, height: `${height}px` }} 
        />
    );
}
