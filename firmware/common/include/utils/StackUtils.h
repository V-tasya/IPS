#pragma once

#include <GTL.h>
#include <stddef.h>

namespace common::utils
{
    template <typename T, size_t capacity>
    inline bool isStackStaticEmpty(const gtl::stack_static<T, capacity> &stack)
    {
        return stack.length() == 0;
    }

    template <typename T, size_t capacity>
    inline bool isStackStaticFull(const gtl::stack_static<T, capacity> &stack)
    {
        return stack.length() >= stack.capacity();
    }

    template <typename T, size_t capacity>
    inline size_t copyStackStatic(
        gtl::stack_static<T, capacity> &destination,
        const gtl::stack_static<T, capacity> &source)
    {
        destination.clear();

        size_t copied = 0;
        for (size_t i = 0; i < source.length(); ++i)
        {
            if (!destination.push(source[i]))
            {
                break;
            }
            ++copied;
        }

        return copied;
    }
}
