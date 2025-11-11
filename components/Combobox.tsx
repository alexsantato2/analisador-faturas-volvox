import React, { useState, useRef, useEffect } from 'react';

interface ComboboxProps {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export const Combobox: React.FC<ComboboxProps> = ({ options, value, onChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (isOpen) {
            setIsOpen(false);
            onChange(inputValue); // Commit the value on blur
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [containerRef, inputValue, onChange, isOpen]);

  const filteredOptions = options.filter(option =>
    option.toLowerCase().includes(inputValue.toLowerCase())
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    if (!isOpen) {
        setIsOpen(true);
    }
  };
  
  const handleInputBlur = () => {
    // A short delay to allow click on option to register before closing
    setTimeout(() => {
        if (document.activeElement !== containerRef.current?.querySelector('input')) {
            setIsOpen(false);
            onChange(inputValue);
        }
    }, 150);
  };

  const handleOptionClick = (option: string) => {
    setInputValue(option);
    onChange(option);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <input
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onFocus={() => setIsOpen(true)}
        onBlur={handleInputBlur}
        placeholder={placeholder}
        className="w-full bg-slate-100 dark:bg-slate-700 p-2 rounded border border-transparent focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
      />
      {isOpen && (
        <ul className="absolute z-20 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-lg max-h-60 overflow-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => (
              <li
                key={index}
                onMouseDown={(e) => e.preventDefault()} // Prevent blur from firing before click
                onClick={() => handleOptionClick(option)}
                className="px-3 py-2 text-sm cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
              >
                {option}
              </li>
            ))
          ) : (
             <li className="px-3 py-2 text-sm text-slate-500">Nenhuma opção encontrada. Digite para adicionar.</li>
          )}
        </ul>
      )}
    </div>
  );
};
