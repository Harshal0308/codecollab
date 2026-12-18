"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LANGUAGE_CONFIG, SUPPORTED_LANGUAGES } from "@/lib/languages";

export function NewFileModal({ onCreate, open, onOpenChange, existingNames = [] }) {
  const [fileName, setFileName] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [error, setError] = useState("");

  const handleCreate = (e) => {
    e.preventDefault();
    const trimmedName = fileName.trim();
    if (!trimmedName) {
      setError("Please enter a valid file name.");
      return;
    }
    if (existingNames.includes(trimmedName)) {
      setError("A file with this name already exists in this room.");
      return;
    }

    onCreate({ name: trimmedName, language });
    setFileName("");
    setLanguage("javascript");
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setError("");
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md backdrop-blur-md bg-gray-900/95 text-white border-gray-700">
        <DialogHeader>
          <DialogTitle>Create New File</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <p className="text-sm text-red-400 bg-red-900/30 border border-red-800 rounded p-2">
              {error}
            </p>
          )}
          <Input
            placeholder="Enter file name (e.g. main.js)"
            value={fileName}
            onChange={(e) => {
              setFileName(e.target.value);
              if (error) setError("");
            }}
            className="bg-gray-800 border-gray-600 text-white"
          />
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="w-full bg-gray-800 border-gray-600 text-white">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent className="bg-gray-800 border-gray-600 text-white">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <SelectItem key={lang} value={lang}>
                  {LANGUAGE_CONFIG[lang].label} ({lang})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white">
            Create File
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
