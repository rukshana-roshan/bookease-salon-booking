package com.bookease.backend.common;

/** Thrown when a request clashes with existing data (e.g. a slot that is already taken). */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
