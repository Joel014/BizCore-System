import React from 'react';

const Skeleton = ({ width, height, borderRadius = '12px', className = '' }) => {
    return (
        <div
            className={`skeleton-base ${className}`}
            style={{
                width: width || '100%',
                height: height || '20px',
                borderRadius
            }}
        />
    );
};

export default Skeleton;
