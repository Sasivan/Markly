"use client";

import * as React from "react";
import { User, Edit2, Save, Calendar, MapPin, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProfileDetailsCardProps {
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  dob: string;
  onDobChange: (value: string) => void;
  location: string;
  onLocationChange: (value: string) => void;
  bio: string;
  onBioChange: (value: string) => void;
  isEditing: boolean;
  onSetEditing: (editing: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
}

export function ProfileDetailsCard({
  displayName,
  onDisplayNameChange,
  dob,
  onDobChange,
  location,
  onLocationChange,
  bio,
  onBioChange,
  isEditing,
  onSetEditing,
  isSaving,
  onSave,
}: ProfileDetailsCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            <span>Personal Details</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your profile information and details.
          </p>
        </div>
        {!isEditing ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSetEditing(true)}
            className="text-xs h-7 px-3 cursor-pointer gap-1.5"
          >
            <Edit2 className="h-3 w-3" />
            <span>Edit Details</span>
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={onSave}
              disabled={isSaving}
              className="text-xs h-7 px-3 cursor-pointer gap-1.5"
            >
              <Save className="h-3 w-3" />
              <span>{isSaving ? "Saving..." : "Save Details"}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSetEditing(false)}
              className="text-xs h-7 px-2.5 cursor-pointer"
            >
              Cancel
            </Button>
          </div>
        )}
      </div>

      {!isEditing ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-md border border-border bg-card space-y-1">
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Full Name</span>
            </div>
            <div className="text-xs font-medium text-foreground">
              {displayName || "Not set"}
            </div>
          </div>

          <div className="p-3 rounded-md border border-border bg-card space-y-1">
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Date of Birth (DOB)</span>
            </div>
            <div className="text-xs font-medium text-foreground">
              {dob ? (
                new Date(dob).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              ) : (
                <span className="text-muted-foreground font-normal">Not provided</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-md border border-border bg-card space-y-1">
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Location</span>
            </div>
            <div className="text-xs font-medium text-foreground">
              {location || <span className="text-muted-foreground font-normal">Not set</span>}
            </div>
          </div>

          <div className="sm:col-span-2 p-3 rounded-md border border-border bg-card space-y-1">
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Bio / About</span>
            </div>
            <div className="text-xs text-foreground line-clamp-2">
              {bio || <span className="text-muted-foreground font-normal">No bio added yet</span>}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Full Name</label>
              <Input
                type="text"
                value={displayName}
                onChange={(e) => onDisplayNameChange(e.target.value)}
                placeholder="Your full name"
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Date of Birth (DOB)</label>
              <Input
                type="date"
                value={dob}
                onChange={(e) => onDobChange(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Location</label>
              <Input
                type="text"
                value={location}
                onChange={(e) => onLocationChange(e.target.value)}
                placeholder="e.g. San Francisco, CA"
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Bio / About</label>
            <Input
              type="text"
              value={bio}
              onChange={(e) => onBioChange(e.target.value)}
              placeholder="A short sentence about you..."
              className="h-8 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}
